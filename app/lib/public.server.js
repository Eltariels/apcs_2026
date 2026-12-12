import { and, count, desc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'

// Lecture des contenus EN LIGNE pour le site public.

/** Condition « visible dans les listes » : publié, ou programmé dont la date est passée. */
function enLigne(now) {
  return or(
    eq(schema.entries.status, 'published'),
    and(eq(schema.entries.status, 'scheduled'), lte(schema.entries.publishAt, now)),
  )
}

/** Date affichée d'un contenu en ligne. */
const datePublication = sql`coalesce(${schema.entries.publishedAt}, ${schema.entries.publishAt})`

/**
 * Liste paginée des contenus en ligne d'un type.
 * @param {{ type: string, archives?: boolean, page?: number, parPage?: number, categorie?: string|null }} opts
 */
export async function listLive({ type, archives = false, page = 1, parPage = 12, categorie = null }) {
  const db = getDb()
  const now = Date.now()
  const conds = [eq(schema.entries.type, type), isNull(schema.entries.deletedAt)]
  conds.push(archives ? eq(schema.entries.status, 'archived') : enLigne(now))
  if (categorie) conds.push(sql`json_extract(${schema.entries.data}, '$.category') = ${categorie}`)
  const [items, total] = await db.batch([
    db.select({ id: schema.entries.id, slug: schema.entries.slug, data: schema.entries.data, date: datePublication.as('date_pub') })
      .from(schema.entries).where(and(...conds)).orderBy(desc(datePublication)).limit(parPage).offset((page - 1) * parPage),
    db.select({ n: count() }).from(schema.entries).where(and(...conds)),
  ])
  const n = total[0]?.n ?? 0
  return { items, total: n, pages: Math.max(1, Math.ceil(n / parPage)) }
}

/** Valeur d'un champ de la version en ligne. */
const enLigneChamp = (nom) => sql`json_extract(${schema.entries.data}, ${`$.${nom}`})`

/** Familles de races pour le filtre public. */
export const FILTRE_RACES = {
  colley: ['colley-long', 'colley-court'],
  shetland: ['shetland'],
  autre: ['croise', 'autre'],
}

/**
 * Chiens en ligne selon leur situation (page « Adopter », « Nos adoptés »…).
 * @param {{ situations: string[], race?: string|null, sexe?: string|null, page?: number, parPage?: number,
 *   tri?: 'urgence'|'adoption'|'recent' }} opts
 */
export async function listDogs({ situations, race = null, sexe = null, page = 1, parPage = 24, tri = 'urgence' }) {
  const db = getDb()
  const now = Date.now()
  const conds = [eq(schema.entries.type, 'chien'), isNull(schema.entries.deletedAt), enLigne(now),
    inArray(enLigneChamp('dogStatus'), situations)]
  if (race && FILTRE_RACES[race]) conds.push(inArray(enLigneChamp('race'), FILTRE_RACES[race]))
  if (sexe === 'male' || sexe === 'femelle') conds.push(sql`${enLigneChamp('sex')} = ${sexe}`)

  // Tri : les urgences d'abord, puis dans l'ordre des situations demandées.
  const ordreSituation = sql.join([sql`case ${enLigneChamp('dogStatus')}`,
    ...situations.map((s, i) => sql`when ${s} then ${i}`), sql`else 99 end`], sql` `)
  const orderBy = tri === 'adoption'
    ? [desc(enLigneChamp('adoptedAt')), desc(datePublication)]
    : tri === 'recent' ? [desc(schema.entries.updatedAt)]
    : [ordreSituation, desc(datePublication)]

  const [items, total] = await db.batch([
    db.select({ id: schema.entries.id, slug: schema.entries.slug, data: schema.entries.data })
      .from(schema.entries).where(and(...conds)).orderBy(...orderBy).limit(parPage).offset((page - 1) * parPage),
    db.select({ n: count() }).from(schema.entries).where(and(...conds)),
  ])
  const n = total[0]?.n ?? 0
  return { items, total: n, pages: Math.max(1, Math.ceil(n / parPage)) }
}

/** Nombre de chiens en ligne par situation (tableau de bord, bandeaux). */
export async function countDogsBySituation() {
  const now = Date.now()
  const rows = await getDb().select({ s: enLigneChamp('dogStatus').as('s'), n: count() }).from(schema.entries)
    .where(and(eq(schema.entries.type, 'chien'), isNull(schema.entries.deletedAt), enLigne(now)))
    .groupBy(enLigneChamp('dogStatus')).all()
  return Object.fromEntries(rows.map((r) => [r.s, r.n]))
}

/** Un contenu en ligne (ou archivé) par son adresse. */
export async function getLiveBySlug(type, slug) {
  const now = Date.now()
  return getDb().select().from(schema.entries).where(and(
    eq(schema.entries.type, type), eq(schema.entries.slug, slug), isNull(schema.entries.deletedAt),
    or(enLigne(now), eq(schema.entries.status, 'archived')),
  )).get()
}

/** Charge les images utilisées, indexées par id. @param {(string|null|undefined)[]} ids */
export async function mediaMap(ids) {
  const uniques = [...new Set(ids.filter(Boolean))]
  if (!uniques.length) return {}
  const rows = await getDb().select().from(schema.media)
    .where(and(inArray(schema.media.id, uniques), isNull(schema.media.deletedAt))).all()
  return Object.fromEntries(rows.map((m) => [m.id, m]))
}

/** Situations de chiens affichées par le bloc « Liste de chiens ». */
const BLOC_CHIENS = {
  adopter: { situations: ['sos', 'adoption', 'retraite', 'reserve'], tri: 'urgence', lien: '/adopter' },
  sos: { situations: ['sos'], tri: 'urgence', lien: '/adopter' },
  retraite: { situations: ['retraite'], tri: 'urgence', lien: '/panier-retraite' },
  adoptes: { situations: ['adopte'], tri: 'adoption', lien: '/nos-adoptes' },
}

/**
 * Données nécessaires à l'affichage d'une liste de blocs :
 * images, et contenus des blocs « vivants » (liste de chiens, dernières actualités).
 * @param {any[]} blocks
 * @param {(id: string) => any} getBlockType
 * @param {(bloc: any) => Promise<any>} [pluginLoader] données des blocs apportés par les extensions
 */
export async function loadBlocksData(blocks, getBlockType, pluginLoader) {
  const liste = Array.isArray(blocks) ? blocks : []
  const ids = []
  for (const b of liste) {
    const def = getBlockType(b.type)
    for (const f of def?.fields ?? []) {
      if (f.type === 'image') ids.push(b[f.name])
      if (f.type === 'gallery') ids.push(...(b[f.name] ?? []))
    }
  }
  /** @type {Record<string, any>} */
  const vivants = {}
  await Promise.all(liste.map(async (b) => {
    if (b.type === 'chiens') {
      const conf = BLOC_CHIENS[b.which] ?? BLOC_CHIENS.adopter
      const r = await listDogs({ situations: conf.situations, tri: conf.tri, parPage: Number(b.count) || 6 })
      vivants[b.id] = { items: r.items, total: r.total, lien: conf.lien }
      ids.push(...r.items.map((i) => i.data?.cover))
    } else if (b.type === 'actualites') {
      const r = await listLive({ type: 'article', parPage: Number(b.count) || 3, categorie: b.category || null })
      vivants[b.id] = { items: r.items, total: r.total }
      ids.push(...r.items.map((i) => i.data?.cover))
    } else if (pluginLoader && getBlockType(b.type)?.plugin) {
      const d = await pluginLoader(b)
      if (d !== undefined) vivants[b.id] = d
    }
  }))
  return { medias: await mediaMap(ids), vivants }
}
