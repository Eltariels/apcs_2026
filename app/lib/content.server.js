import { and, desc, eq, inArray, isNotNull, isNull, lt, ne } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { logActivity } from './activity.server.js'
import { bumpCacheVersion } from './cache.server.js'
import { autoRedirect } from './redirects.server.js'
import { can } from './permissions.js'
import { CONTENT_TYPES, SEO_FIELDS, getContentType } from '../content/types.js'
import { LIVE_INTENTS, NOUVEAU, transition } from '../content/workflow.js'
import { emptyValues, imagesUsed, incompleteBlocks, missingFields, parseFields } from '../content/fields.js'
import { getBlockType } from '../content/blocks.js'
import { slugify } from '../content/slug.js'

// LE point d'entrée unique pour enregistrer un contenu.
// Il gère d'office : permissions, validation, modifications simultanées,
// cycle de vie (brouillon → publié…), historique des versions, journal d'activité,
// utilisations des images et cache du site. Chaque nouveau type de contenu en profite.

const MAX_REVISIONS = 30

/** Contenu vide d'un type. @param {import('../content/types.js').ContentType} type */
export function emptyContent(type) {
  return { slug: '', ...emptyValues([...type.fields, ...SEO_FIELDS]) }
}

/** Applique la règle automatique du type (ex. date d'adoption), s'il en a une. */
function applyBeforeSave(type, content) {
  return type.beforeSave ? type.beforeSave(content) : content
}

/**
 * Lit et nettoie les champs envoyés par le formulaire d'édition.
 * Tolérant (un brouillon peut être incomplet) ; les champs obligatoires
 * sont vérifiés seulement à la publication (voir missingRequired).
 * @param {import('../content/types.js').ContentType} type @param {FormData} form
 */
export function parseContent(type, form) {
  const { values, errors } = parseFields([...type.fields, ...SEO_FIELDS], form, { blockTypes: getBlockType })
  return { content: { slug: slugify(String(form.get('slug') ?? '')), ...values }, errors }
}

/** Champs obligatoires manquants (bloque la publication, pas le brouillon). */
export function missingRequired(type, content) {
  const manquants = missingFields(type.fields, content, 'Obligatoire pour publier.')
  for (const f of type.fields) {
    if (f.type !== 'blocks' || manquants[f.name]) continue
    const incomplets = incompleteBlocks(content?.[f.name], getBlockType)
    if (incomplets.length) manquants[f.name] = incomplets.join(' ')
  }
  return manquants
}

/** Peut-on modifier ce contenu ? */
export function canEdit(user, entry) {
  return can(user, 'content.edit_all') || (can(user, 'content.edit_own') && entry.authorId === user.id)
}

/** @param {string} id */
export async function getEntry(id) {
  return getDb().select().from(schema.entries).where(eq(schema.entries.id, id)).get()
}

/** Libellé lisible pour le journal : « l’actualité « Titre » ». */
function label(type, title) {
  return `${type.feminin ? 'l’' : 'le '}${type.singulier} « ${title || 'Sans titre'} »`
}

/** Met à jour la table des utilisations d'images pour ce contenu. */
async function syncMediaUsage(type, entry) {
  const db = getDb()
  const ids = new Map()
  for (const version of [entry.data, entry.draft]) {
    for (const [id, lib] of imagesUsed([...type.fields, ...SEO_FIELDS], version, getBlockType)) if (!ids.has(id)) ids.set(id, lib)
  }
  await db.delete(schema.mediaUsage).where(and(eq(schema.mediaUsage.entityType, type.id), eq(schema.mediaUsage.entityId, entry.id)))
  if (!ids.size || entry.deletedAt) return
  const titre = entry.draft?.title || entry.data?.title || 'Sans titre'
  const existants = await db.select({ id: schema.media.id }).from(schema.media).where(inArray(schema.media.id, [...ids.keys()])).all()
  if (!existants.length) return
  await db.insert(schema.mediaUsage).values(existants.map(({ id }) => ({
    mediaId: id, entityType: type.id, entityId: entry.id,
    label: `${type.singulier[0].toUpperCase()}${type.singulier.slice(1)} « ${titre} » – ${ids.get(id)}`,
    url: `${type.admin}/${entry.id}`,
  })))
}

async function addRevision(entry, kind, data, user) {
  const db = getDb()
  await db.insert(schema.revisions).values({
    entryId: entry.id, version: entry.version, kind, title: data?.title ?? '', data,
    authorId: user.id, authorLabel: user.name, createdAt: Date.now(),
  })
  // On ne garde que les 30 dernières versions.
  const anciennes = await db.select({ id: schema.revisions.id }).from(schema.revisions)
    .where(eq(schema.revisions.entryId, entry.id)).orderBy(desc(schema.revisions.createdAt)).limit(1000).offset(MAX_REVISIONS).all()
  if (anciennes.length) await db.delete(schema.revisions).where(inArray(schema.revisions.id, anciennes.map((r) => r.id)))
}

/** Crée un nouveau brouillon vide (ou à partir d'un contenu existant : « Dupliquer »). */
export async function createEntry(request, user, typeId, { from, modele } = {}) {
  const type = getContentType(typeId)
  if (!can(user, 'content.create')) throw new Response('Permission refusée.', { status: 403 })
  const now = Date.now()
  // modele : contenu de départ tout prêt (ex. la page d'accueil du modèle « Horizon bleu »).
  const base = from ? { ...(from.draft ?? from.data), slug: '' } : modele ? { ...emptyContent(type), ...structuredClone(modele) } : emptyContent(type)
  if (from) base.title = `${base.title || 'Sans titre'} (copie)`
  const entry = {
    id: crypto.randomUUID(), type: type.id, status: from ? 'draft' : NOUVEAU, title: base.title ?? '', slug: null,
    data: null, draft: base, authorId: user.id, lastEditorId: user.id, version: 1,
    publishAt: null, publishedAt: null, archivedAt: null, createdAt: now, updatedAt: now, deletedAt: null,
  }
  await getDb().insert(schema.entries).values(entry)
  await syncMediaUsage(type, entry)
  // Un nouveau contenu n'est noté au journal qu'à son premier enregistrement (voir saveEntry).
  if (from) {
    await logActivity(request, {
      user, action: 'entry.duplicate', entityType: type.id, entityId: entry.id,
      summary: `${user.name} a dupliqué ${label(type, from.title)}`,
    })
  }
  return entry
}

/**
 * Enregistre un contenu selon une intention (enregistrer, publier, programmer…).
 * @returns {Promise<{ ok?: string, error?: string, errors?: Record<string,string>, conflict?: any, entry?: any }>}
 */
export async function saveEntry(request, user, entryId, { intent, version, content, publishAt = null }) {
  const db = getDb()
  const entry = await getEntry(entryId)
  if (!entry || entry.deletedAt) return { error: 'Contenu introuvable.' }
  const type = getContentType(entry.type)
  if (!canEdit(user, entry)) return { error: 'Vous ne pouvez modifier que vos propres contenus.' }

  // Modifications simultanées : quelqu'un a enregistré depuis l'ouverture de la page ?
  if (version != null && Number(version) !== entry.version) {
    const auteur = entry.lastEditorId
      ? await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, entry.lastEditorId)).get()
      : null
    return { conflict: { par: auteur?.name ?? 'quelqu’un', le: entry.updatedAt } }
  }

  const now = Date.now()
  if (content) content = applyBeforeSave(type, content)
  const result = transition(entry, intent, { content, now, publishAt, canPublish: can(user, 'content.publish') })
  if ('error' in result) return { error: result.error }
  const patch = result.patch

  // Mise en ligne : champs obligatoires et adresse unique.
  let slug = entry.slug
  if (intent === 'publish' || intent === 'schedule') {
    const enLigne = patch.data
    const manquants = missingRequired(type, enLigne)
    if (Object.keys(manquants).length) return { error: 'Complétez les champs obligatoires avant de publier.', errors: manquants }
    slug = enLigne.slug || slugify(enLigne.title) || entry.id.slice(0, 8)
    if (type.reservedSlugs?.includes(slug)) {
      return { error: `L’adresse « ${slug} » est réservée par le site. Choisissez-en une autre.`, errors: { slug: 'Adresse réservée.' } }
    }
    const pris = await db.select({ id: schema.entries.id, title: schema.entries.title }).from(schema.entries)
      .where(and(eq(schema.entries.type, type.id), eq(schema.entries.slug, slug), ne(schema.entries.id, entry.id))).get()
    if (pris) return { error: `L’adresse « ${slug} » est déjà utilisée par « ${pris.title} ». Modifiez l’adresse.`, errors: { slug: 'Adresse déjà utilisée.' } }
    patch.data = { ...enLigne, slug }
  }

  const titre = (patch.draft ?? patch.data ?? entry.draft ?? entry.data)?.title ?? entry.title
  const next = { ...entry, ...patch, slug, title: titre, version: entry.version + 1, lastEditorId: user.id, updatedAt: now }
  const res = await db.update(schema.entries).set({
    status: next.status, data: next.data, draft: next.draft, slug: next.slug, title: next.title,
    publishAt: next.publishAt, publishedAt: next.publishedAt, archivedAt: next.archivedAt,
    version: next.version, lastEditorId: user.id, updatedAt: now,
  }).where(and(eq(schema.entries.id, entry.id), eq(schema.entries.version, entry.version)))
  // Quelqu'un a enregistré à la même seconde : on n'écrase rien.
  if (res?.meta && res.meta.changes === 0) return { conflict: { par: 'quelqu’un', le: now } }

  await syncMediaUsage(type, next)
  if (LIVE_INTENTS.has(intent)) await bumpCacheVersion()
  if (entry.status === NOUVEAU) {
    await logActivity(request, {
      user, action: 'entry.create', entityType: type.id, entityId: entry.id,
      summary: `${user.name} a créé ${label(type, titre)}`,
    })
  }
  // Une page déjà en ligne change d'adresse : l'ancienne renvoie vers la nouvelle.
  if ((intent === 'publish' || intent === 'schedule') && entry.data && entry.slug && entry.slug !== slug) {
    await autoRedirect(request, user, `${type.public}/${entry.slug}`, `${type.public}/${slug}`, titre)
  }

  // Les sauvegardes automatiques ne remplissent ni l'historique ni le journal.
  if (intent === 'autosave') return { ok: 'Enregistré automatiquement.', entry: next }

  await addRevision(next, intent === 'publish' || intent === 'schedule' ? 'publish' : 'save', next.draft ?? next.data, user)
  const L = label(type, titre)
  const messages = {
    save: [`${user.name} a enregistré ${L}`, 'Brouillon enregistré.'],
    submit: [`${user.name} a envoyé ${L} en relecture`, 'Envoyé en relecture. Un éditeur va le vérifier.'],
    publish: [`${user.name} a publié ${L}`, entry.status === 'published' ? 'Mise à jour publiée.' : 'Publié ! C’est en ligne.'],
    schedule: [`${user.name} a programmé ${L}`, 'Publication programmée.'],
    unpublish: [`${user.name} a retiré ${L} du site`, 'Retiré du site (redevenu brouillon).'],
    archive: [`${user.name} a archivé ${L}`, 'Archivé : retiré des listes, la page reste accessible.'],
    unarchive: [`${user.name} a désarchivé ${L}`, 'Désarchivé : de nouveau dans les listes.'],
    discard: [`${user.name} a abandonné les modifications de ${L}`, 'Modifications abandonnées.'],
  }
  const [resume, ok] = messages[intent]
  await logActivity(request, {
    user, action: `entry.${intent}`, entityType: type.id, entityId: entry.id, summary: resume,
    details: intent === 'schedule' ? { publication: new Date(next.publishAt).toISOString() } : undefined,
  })
  return { ok, entry: next }
}

/**
 * Modification « en un clic » d'un champ depuis la liste (ex. situation d'un chien).
 * S'applique à la fois à la version en ligne et au brouillon, sans republier le reste.
 * Le type doit l'autoriser (quickFields).
 */
export async function setQuickField(request, user, entryId, field, value) {
  const db = getDb()
  const entry = await getEntry(entryId)
  if (!entry || entry.deletedAt) return { error: 'Contenu introuvable.' }
  const type = getContentType(entry.type)
  const def = type.fields.find((f) => f.name === field)
  if (!def || !type.quickFields?.includes(field)) return { error: 'Ce champ ne se modifie pas depuis la liste.' }
  if (def.type === 'select' && !def.options?.some((o) => o.value === value)) return { error: 'Valeur invalide.' }
  if (!canEdit(user, entry)) return { error: 'Vous ne pouvez modifier que vos propres contenus.' }
  // Changer une fiche en ligne modifie le site : réservé à ceux qui peuvent publier.
  if (entry.data && !can(user, 'content.publish')) return { error: 'Seul un éditeur peut modifier un contenu en ligne.' }

  const avant = (entry.draft ?? entry.data)?.[field]
  if (avant === value) return { ok: 'Aucune modification.' }
  const maj = (v) => (v ? applyBeforeSave(type, { ...v, [field]: value }) : v)
  const now = Date.now()
  const next = { ...entry, data: maj(entry.data), draft: maj(entry.draft), version: entry.version + 1, lastEditorId: user.id, updatedAt: now }
  const res = await db.update(schema.entries)
    .set({ data: next.data, draft: next.draft, version: next.version, lastEditorId: user.id, updatedAt: now })
    .where(and(eq(schema.entries.id, entry.id), eq(schema.entries.version, entry.version)))
  if (res?.meta && res.meta.changes === 0) return { error: 'Quelqu’un vient de modifier ce contenu : rechargez la page.' }

  if (entry.data) await bumpCacheVersion()
  await addRevision(next, 'save', next.draft ?? next.data, user)
  const libelle = (v) => def.options?.find((o) => o.value === v)?.label ?? v
  await logActivity(request, {
    user, action: 'entry.quick', entityType: type.id, entityId: entry.id,
    summary: `${user.name} a passé ${label(type, entry.title)} à « ${libelle(value)} »`,
    details: { [field]: { avant: libelle(avant), apres: libelle(value) } },
  })
  return { ok: `${entry.title || 'Sans titre'} : ${libelle(value)}.`, version: next.version }
}

/** Corbeille, restauration, suppression définitive. */
export async function trashEntries(request, user, ids, action) {
  if (!can(user, 'content.delete')) return { error: 'Vous n’avez pas la permission de supprimer.' }
  const db = getDb()
  const cibles = await db.select().from(schema.entries).where(inArray(schema.entries.id, ids)).all()
  if (!cibles.length) return { error: 'Contenus introuvables.' }
  const now = Date.now()
  const type = getContentType(cibles[0].type)
  const titres = cibles.map((e) => e.title || 'Sans titre')

  if (action === 'trash') {
    await db.update(schema.entries).set({ deletedAt: now, updatedAt: now }).where(inArray(schema.entries.id, ids))
  } else if (action === 'restore') {
    await db.update(schema.entries).set({ deletedAt: null, updatedAt: now }).where(inArray(schema.entries.id, ids))
  } else if (action === 'delete') {
    const enCorbeille = cibles.filter((e) => e.deletedAt).map((e) => e.id)
    if (!enCorbeille.length) return { error: 'Mettez d’abord à la corbeille.' }
    await db.delete(schema.mediaUsage).where(and(eq(schema.mediaUsage.entityType, type.id), inArray(schema.mediaUsage.entityId, enCorbeille)))
    await db.delete(schema.entries).where(and(inArray(schema.entries.id, enCorbeille), isNotNull(schema.entries.deletedAt)))
  } else return { error: 'Action inconnue.' }

  for (const e of cibles) {
    if (action === 'delete') continue
    await syncMediaUsage(type, { ...e, deletedAt: action === 'trash' ? now : null })
  }
  await bumpCacheVersion()
  const n = cibles.length
  const verbes = { trash: 'mis à la corbeille', restore: 'restauré', delete: 'supprimé définitivement' }
  await logActivity(request, {
    user, action: `entry.${action}`, entityType: type.id, entityId: n === 1 ? cibles[0].id : undefined,
    summary: `${user.name} a ${verbes[action]} ${n === 1 ? label(type, titres[0]) : `${n} ${type.label.toLowerCase()}`}`,
    details: n > 1 ? { contenus: titres } : undefined,
  })
  const ok = { trash: 'mis à la corbeille', restore: 'restauré', delete: 'supprimé définitivement' }
  return { ok: n > 1 ? `${n} contenus ${ok[action].replace(/^(\S+)/, '$1s')}.` : `Contenu ${ok[action]}.` }
}

/** Remet une ancienne version dans le brouillon (rien n'est mis en ligne). */
export async function restoreRevision(request, user, entryId, revisionId) {
  const db = getDb()
  const entry = await getEntry(entryId)
  if (!entry || !canEdit(user, entry)) return { error: 'Action impossible.' }
  const rev = await db.select().from(schema.revisions)
    .where(and(eq(schema.revisions.id, Number(revisionId)), eq(schema.revisions.entryId, entryId))).get()
  if (!rev) return { error: 'Version introuvable.' }
  const type = getContentType(entry.type)
  const now = Date.now()
  const next = { ...entry, draft: rev.data, title: rev.data?.title ?? entry.title, version: entry.version + 1, updatedAt: now, lastEditorId: user.id }
  await db.update(schema.entries).set({ draft: next.draft, title: next.title, version: next.version, updatedAt: now, lastEditorId: user.id }).where(eq(schema.entries.id, entryId))
  await addRevision(next, 'restore', rev.data, user)
  await syncMediaUsage(type, next)
  await logActivity(request, {
    user, action: 'entry.revision_restore', entityType: type.id, entityId: entryId,
    summary: `${user.name} a rétabli une ancienne version de ${label(type, next.title)} (du ${new Date(rev.createdAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })})`,
  })
  return { ok: 'Ancienne version rétablie dans le brouillon. Publiez pour la mettre en ligne.' }
}

/** Publie les contenus programmés dont la date est passée (tâche automatique). */
export async function publishDueEntries() {
  const db = getDb()
  const now = Date.now()
  const dus = await db.select().from(schema.entries)
    .where(and(eq(schema.entries.status, 'scheduled'), lt(schema.entries.publishAt, now + 1), isNull(schema.entries.deletedAt))).all()
  if (!dus.length) return 0
  await db.update(schema.entries).set({ status: 'published', publishAt: null, updatedAt: now })
    .where(inArray(schema.entries.id, dus.map((e) => e.id)))
  await bumpCacheVersion()
  const fake = new Request('https://cron.local/')
  for (const e of dus) {
    const type = CONTENT_TYPES[e.type]
    await logActivity(fake, { userLabel: 'Système (publication programmée)', action: 'entry.publish', entityType: e.type, entityId: e.id, summary: `Publication programmée : ${type ? label(type, e.title) : e.title} est en ligne` })
  }
  return dus.length
}

/** Supprime définitivement les contenus en corbeille depuis plus de 30 jours. */
/** Supprime les contenus ouverts avec « + Nouveau… » puis abandonnés sans être enregistrés (plus de 24 h). */
export async function purgeAbandonedEntries(hours = 24) {
  const db = getDb()
  const vieux = await db.select({ id: schema.entries.id }).from(schema.entries)
    .where(and(eq(schema.entries.status, NOUVEAU), lt(schema.entries.createdAt, Date.now() - hours * 3600000))).all()
  if (!vieux.length) return 0
  const ids = vieux.map((e) => e.id)
  await db.delete(schema.mediaUsage).where(inArray(schema.mediaUsage.entityId, ids))
  await db.delete(schema.entries).where(inArray(schema.entries.id, ids))
  return ids.length
}

export async function purgeTrashedEntries(days = 30) {
  const db = getDb()
  const limite = Date.now() - days * 86400000
  const vieux = await db.select({ id: schema.entries.id, type: schema.entries.type }).from(schema.entries)
    .where(and(isNotNull(schema.entries.deletedAt), lt(schema.entries.deletedAt, limite))).all()
  if (!vieux.length) return 0
  const ids = vieux.map((e) => e.id)
  await db.delete(schema.mediaUsage).where(inArray(schema.mediaUsage.entityId, ids))
  await db.delete(schema.entries).where(inArray(schema.entries.id, ids))
  return ids.length
}
