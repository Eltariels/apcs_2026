import { and, eq, isNull, lte, or } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { getHomePageId, readSettings } from './settings.server.js'
import { loadBlocksData, mediaMap } from './public.server.js'
import { getBlockType } from '../content/blocks.js'
import { bumpCacheVersion } from './cache.server.js'
import { logActivity } from './activity.server.js'
import { activeIds, pluginBlockData, pluginsState } from './plugins.server.js'

// Pages en blocs : lecture pour le site public.

/** Page en ligne (publiée, ou programmée dont l'heure est passée) par son identifiant. */
async function pageEnLigne(cond) {
  const now = Date.now()
  return getDb().select().from(schema.entries).where(and(
    eq(schema.entries.type, 'page'), cond, isNull(schema.entries.deletedAt),
    or(eq(schema.entries.status, 'published'), eq(schema.entries.status, 'archived'),
      and(eq(schema.entries.status, 'scheduled'), lte(schema.entries.publishAt, now))),
  )).get()
}

/** Tout ce qu'il faut pour afficher une page : contenu, images, blocs « vivants ». */
export async function pageData(entry, contenu = entry.data) {
  const { plugins } = await readSettings(['plugins'])
  const state = pluginsState(plugins?.value)
  const [data, seo] = await Promise.all([
    loadBlocksData(contenu.blocks, getBlockType, (bloc) => pluginBlockData(bloc, state)),
    mediaMap([contenu.seoImage]),
  ])
  return {
    page: contenu,
    data: { ...data, pluginsActifs: activeIds(state) },
    image: seo[contenu.seoImage] ?? null,
  }
}

/** Extensions actives (identifiants), d'après la valeur enregistrée. */
export function actifs(pluginsValue) {
  return activeIds(pluginsState(pluginsValue))
}

/** Page publique par son adresse. */
export async function getPageBySlug(slug) {
  return pageEnLigne(eq(schema.entries.slug, slug))
}

/** Page d'accueil choisie, si elle est en ligne. */
export async function getHomePage() {
  const id = await getHomePageId()
  return id ? pageEnLigne(eq(schema.entries.id, id)) : null
}

/**
 * Choisit (ou retire) la page d'accueil du site.
 * @param {Request} request @param {any} user @param {any} entry page concernée @param {boolean} choisir
 */
export async function setHomePage(request, user, entry, choisir) {
  const now = Date.now()
  await getDb().insert(schema.settings).values({ key: 'accueil', value: { pageId: choisir ? entry.id : null }, updatedAt: now })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: { pageId: choisir ? entry.id : null }, updatedAt: now } })
  await bumpCacheVersion()
  const titre = entry.title || 'Sans titre'
  await logActivity(request, {
    user, action: 'settings.home', entityType: 'page', entityId: entry.id,
    summary: choisir ? `${user.name} a choisi la page « ${titre} » comme page d’accueil` : `${user.name} a retiré la page « ${titre} » de l’accueil`,
  })
  if (!choisir) return { ok: 'L’accueil du site affiche de nouveau la page d’accueil du modèle.' }
  return { ok: entry.data ? 'C’est maintenant la page d’accueil du site.' : 'Page d’accueil choisie. Publiez-la pour qu’elle apparaisse sur le site.' }
}
