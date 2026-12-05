import { data } from 'react-router'
import { eq } from 'drizzle-orm'
import { requirePermission } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { MAX_UPLOAD, deleteObjects, getMedia, putVariants, sniffImage } from '~/lib/media.server.js'
import { formatSize } from '~/lib/format.js'

// Point d'envoi des images (appelé en fetch par l'interface, voir image.client.js).
// Reçoit deux versions déjà redimensionnées dans le navigateur.

/** @param {FormDataEntryValue | null} entry */
async function readFile(entry) {
  if (!entry || typeof entry === 'string') return null
  const bytes = new Uint8Array(await entry.arrayBuffer())
  return bytes
}

export async function action({ request, context }) {
  const user = requirePermission(context, 'media.upload')
  assertSameOrigin(request)

  const form = await request.formData()
  const large = await readFile(form.get('large'))
  const thumb = await readFile(form.get('thumb'))
  if (!large || !thumb) return data({ error: 'Fichier manquant.' }, { status: 400 })
  if (large.length > MAX_UPLOAD || thumb.length > MAX_UPLOAD) {
    return data({ error: 'Image trop lourde après traitement (10 Mo maximum).' }, { status: 413 })
  }
  const mime = sniffImage(large)
  if (!mime || sniffImage(thumb) !== mime) return data({ error: 'Format d’image non reconnu.' }, { status: 415 })

  const width = Math.round(Number(form.get('width')))
  const height = Math.round(Number(form.get('height')))
  if (!(width > 0 && width <= 4000 && height > 0 && height <= 4000)) {
    return data({ error: 'Dimensions invalides.' }, { status: 400 })
  }
  const originalName = String(form.get('originalName') ?? 'image').slice(0, 200)
  const replaceId = form.get('replaceId') ? String(form.get('replaceId')) : null
  const db = getDb()
  const now = Date.now()

  // --- Remplacement d'une image existante (même fiche, nouveau fichier) ---
  if (replaceId) {
    const existing = await getMedia(replaceId)
    if (!existing || existing.deletedAt) return data({ error: 'Image introuvable.' }, { status: 404 })
    const keys = await putVariants(existing.id, mime, large, thumb)
    await db.update(schema.media).set({
      ...keys, mime, width, height, size: large.length, originalName, updatedAt: now,
    }).where(eq(schema.media.id, existing.id))
    await deleteObjects([existing.keyLarge, existing.keyThumb])
    await logActivity(request, {
      user, action: 'media.replace', entityType: 'media', entityId: existing.id,
      summary: `${user.name} a remplacé l’image « ${existing.title || existing.originalName} »`,
      details: {
        fichier: { avant: existing.originalName, apres: originalName },
        dimensions: { avant: `${existing.width}×${existing.height}`, apres: `${width}×${height}` },
      },
    })
    return { id: existing.id }
  }

  // --- Nouvelle image ---
  const id = crypto.randomUUID()
  const keys = await putVariants(id, mime, large, thumb)
  const title = originalName.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim().slice(0, 120)
  try {
    await db.insert(schema.media).values({
      id, ...keys, mime, originalName, title, alt: '', width, height, size: large.length,
      uploadedBy: user.id, createdAt: now, updatedAt: now, deletedAt: null,
    })
  } catch (e) {
    await deleteObjects([keys.keyLarge, keys.keyThumb]) // pas de fichier orphelin dans R2
    throw e
  }
  await logActivity(request, {
    user, action: 'media.upload', entityType: 'media', entityId: id,
    summary: `${user.name} a ajouté l’image « ${originalName} » (${width}×${height}, ${formatSize(large.length)})`,
  })
  return { id }
}
