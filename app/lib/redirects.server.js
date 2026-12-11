import { data, redirect } from 'react-router'
import { and, count, desc, eq, inArray, lt, ne, sql } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { logActivity } from './activity.server.js'
import { normalizeLink } from '../content/fields.js'

// Redirections et adresses introuvables.
// - Une adresse inconnue est d'abord cherchée dans les redirections (→ renvoi 301).
// - Sinon elle est notée dans « Adresses introuvables », pour pouvoir la rediriger ensuite.
// - Quand une page déjà en ligne change d'adresse, une redirection est créée toute seule.

const MAX_INTROUVABLES = 1000
const INTERDIT = /^\/(admin|media|assets|__)(\/|$)/
// Demandées automatiquement par les navigateurs : pas des liens cassés.
const BRUIT = /^\/(favicon\.ico|apple-touch-icon[\w-]*\.png|\.well-known\/.*)$/

/**
 * Met une adresse sous une forme unique : « /chemin » (+ « ?paramètres » éventuels),
 * sans « / » final. Accepte aussi une adresse complète (https://ancien-site.fr/page).
 * @param {string} saisie @returns {string} '' si invalide
 */
export function normalizePath(saisie) {
  let s = String(saisie ?? '').trim()
  if (!s) return ''
  try {
    if (/^https?:\/\//i.test(s)) { const u = new URL(s); s = u.pathname + u.search }
  } catch { return '' }
  if (!s.startsWith('/') || s.startsWith('//')) s = `/${s.replace(/^\/+/, '')}`
  try { s = decodeURI(s) } catch { /* déjà décodée */ }
  s = s.replace(/\s/g, '%20').replace(/#.*$/, '')
  const [chemin, ...reste] = s.split('?')
  const propre = chemin.length > 1 ? chemin.replace(/\/+$/, '') : chemin
  const requete = reste.join('?')
  return `${propre}${requete ? `?${requete}` : ''}`.slice(0, 500)
}

/**
 * Adresse demandée (chemin + paramètres tels qu'écrits), sans ce qu'ajoute React Router
 * pour ses navigations internes (« .data », « _routes=… »).
 */
function cheminDemande(url) {
  const u = new URL(url)
  const chemin = u.pathname.replace(/\.data$/, '').replace(/^\/_root$/, '/')
  // On garde la requête telle quelle (« ?post/2023/… » des anciens blogs) : pas de réécriture.
  const requete = u.search.slice(1).split('&').filter((x) => x && !x.startsWith('_routes=')).join('&')
  return { chemin: normalizePath(chemin), complet: normalizePath(chemin + (requete ? `?${requete}` : '')) }
}

/**
 * À appeler quand une adresse publique n'existe pas : redirige si une redirection existe,
 * sinon note l'adresse et renvoie une erreur 404. Ne revient jamais (lève toujours).
 * @param {Request} request @returns {Promise<never>}
 */
export async function notFoundOrRedirect(request) {
  const db = getDb()
  const { chemin, complet } = cheminDemande(request.url)
  const candidats = complet !== chemin ? [complet, chemin] : [chemin]
  for (const from of candidats) {
    const r = await db.select().from(schema.redirects).where(eq(schema.redirects.fromPath, from)).get()
    if (r) {
      await db.update(schema.redirects).set({ hits: sql`${schema.redirects.hits} + 1`, lastHitAt: Date.now() }).where(eq(schema.redirects.id, r.id))
      throw redirect(r.toPath, 301)
    }
  }
  if (request.method === 'GET' && !INTERDIT.test(chemin) && !BRUIT.test(chemin)) {
    const now = Date.now()
    const referrer = (request.headers.get('referer') ?? '').slice(0, 300) || null
    await db.insert(schema.notFound).values({ path: complet, hits: 1, referrer, firstAt: now, lastAt: now })
      .onConflictDoUpdate({ target: schema.notFound.path, set: { hits: sql`${schema.notFound.hits} + 1`, lastAt: now, ...(referrer ? { referrer } : {}) } })
  }
  throw data('Page introuvable.', { status: 404 })
}

/**
 * Vérifie et crée (ou met à jour) une redirection.
 * @param {{ from: string, to: string, note?: string, auto?: boolean, user?: any }} r
 * @returns {Promise<{ ok?: string, error?: string }>}
 */
export async function saveRedirect({ from, to, note = '', auto = false, user = null }) {
  const db = getDb()
  const fromPath = normalizePath(from)
  const toPath = to.startsWith('/') ? normalizePath(to) : normalizeLink(to)
  if (!fromPath || fromPath === '/') return { error: 'L’ancienne adresse n’est pas valide (ex. : /ancienne-page).' }
  if (INTERDIT.test(fromPath)) return { error: 'Les adresses de l’espace bénévoles et des images ne peuvent pas être redirigées.' }
  if (!toPath) return { error: 'La nouvelle adresse n’est pas valide (ex. : /adopter ou https://…).' }
  if (toPath === fromPath) return { error: 'Les deux adresses sont identiques.' }

  // Pas de boucle (A → B → A) : on suit la chaîne de redirections.
  let suivant = toPath
  for (let i = 0; i < 10 && suivant.startsWith('/'); i++) {
    if (suivant === fromPath) return { error: 'Cette redirection ferait tourner le visiteur en rond (boucle).' }
    const r = await db.select({ toPath: schema.redirects.toPath }).from(schema.redirects).where(eq(schema.redirects.fromPath, suivant)).get()
    if (!r) break
    suivant = r.toPath
  }

  const now = Date.now()
  await db.insert(schema.redirects).values({ fromPath, toPath, auto, note: note.slice(0, 200) || null, createdBy: user?.name ?? null, createdAt: now })
    .onConflictDoUpdate({ target: schema.redirects.fromPath, set: { toPath, auto, note: note.slice(0, 200) || null } })
  // Les anciennes redirections vers « from » pointent désormais directement vers « to » (pas de chaîne).
  await db.update(schema.redirects).set({ toPath }).where(and(eq(schema.redirects.toPath, fromPath), ne(schema.redirects.fromPath, toPath)))
  // L'adresse n'est plus « introuvable ».
  await db.delete(schema.notFound).where(eq(schema.notFound.path, fromPath))
  return { ok: `${fromPath} renvoie maintenant vers ${toPath}.` }
}

/**
 * Une page en ligne change d'adresse : l'ancienne renvoie vers la nouvelle (liens, Google, Facebook…).
 * @param {Request} request @param {any} user @param {string} ancienne @param {string} nouvelle @param {string} titre
 */
export async function autoRedirect(request, user, ancienne, nouvelle, titre) {
  if (!ancienne || ancienne === nouvelle) return
  const db = getDb()
  // Une redirection qui partait de la nouvelle adresse n'a plus lieu d'être : il y a du contenu.
  await db.delete(schema.redirects).where(eq(schema.redirects.fromPath, nouvelle))
  const r = await saveRedirect({ from: ancienne, to: nouvelle, auto: true, note: `Changement d’adresse de « ${titre} »`, user })
  if (r.ok) {
    await logActivity(request, {
      user, action: 'redirect.auto', entityType: 'redirect', entityId: ancienne,
      summary: `Redirection créée automatiquement : ${ancienne} → ${nouvelle} (« ${titre} » a changé d’adresse)`,
    })
  }
}

/** Ménage : adresses introuvables de plus de 90 jours, et au plus 1000 lignes. */
export async function purgeNotFound() {
  const db = getDb()
  let n = (await db.delete(schema.notFound).where(lt(schema.notFound.lastAt, Date.now() - 90 * 86400000)))?.meta?.changes ?? 0
  const [{ total }] = await db.select({ total: count() }).from(schema.notFound).all()
  if (total > MAX_INTROUVABLES) {
    const vieux = await db.select({ path: schema.notFound.path }).from(schema.notFound)
      .orderBy(desc(schema.notFound.lastAt)).limit(total).offset(MAX_INTROUVABLES).all()
    for (let i = 0; i < vieux.length; i += 50) {
      const lot = vieux.slice(i, i + 50).map((v) => v.path)
      await db.delete(schema.notFound).where(inArray(schema.notFound.path, lot))
      n += lot.length
    }
  }
  return n
}
