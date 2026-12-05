import { and, desc, eq, isNull, like, or } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'

// Liste des images pour le sélecteur (fenêtre « Choisir une image »). Répond en JSON.
export async function loader({ request, context }) {
  currentUser(context)
  const p = new URL(request.url).searchParams
  const db = getDb()
  const cols = {
    id: schema.media.id, title: schema.media.title, alt: schema.media.alt, originalName: schema.media.originalName,
    keyThumb: schema.media.keyThumb, keyMedium: schema.media.keyMedium, keyLarge: schema.media.keyLarge,
    width: schema.media.width, height: schema.media.height, focalX: schema.media.focalX, focalY: schema.media.focalY,
  }

  const id = p.get('id')
  if (id) {
    const item = await db.select(cols).from(schema.media).where(and(eq(schema.media.id, id), isNull(schema.media.deletedAt))).get()
    return Response.json({ items: item ? [item] : [] })
  }

  const q = (p.get('q') ?? '').trim().replace(/[%_]/g, '')
  const page = Math.max(1, Number(p.get('page')) || 1)
  const conds = [isNull(schema.media.deletedAt)]
  if (q) conds.push(or(like(schema.media.title, `%${q}%`), like(schema.media.alt, `%${q}%`), like(schema.media.originalName, `%${q}%`)))
  const items = await db.select(cols).from(schema.media).where(and(...conds))
    .orderBy(desc(schema.media.createdAt)).limit(31).offset((page - 1) * 30).all()
  return Response.json({ items: items.slice(0, 30), plus: items.length > 30, page })
}
