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
