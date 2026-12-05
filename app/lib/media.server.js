import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { randomToken } from './crypto.server.js'

/** Poids maximal accepté par fichier (après traitement dans le navigateur). */
export const MAX_UPLOAD = 10 * 1024 * 1024


/**
 * Vérifie le vrai format d'un fichier en lisant ses premiers octets
 * (on ne fait pas confiance au nom ni au type annoncé).
 * @param {Uint8Array} b
 * @returns {'image/webp' | 'image/jpeg' | null}
 */
export function sniffImage(b) {
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46
    && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp'
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
  return null
}

/**
 * Envoie les trois versions dans R2 et renvoie leurs clés.
 * @param {string} mediaId @param {string} mime
 * @param {{ large: Uint8Array, medium: Uint8Array, thumb: Uint8Array }} files
 */
export async function putVariants(mediaId, mime, files) {
  const ext = mime === 'image/webp' ? 'webp' : 'jpg'
  // Une partie aléatoire dans la clé : chaque remplacement crée une nouvelle adresse,
  // ce qui permet une mise en cache « pour toujours » côté navigateur.
  const version = randomToken(6)
  const keys = {
    keyLarge: `${mediaId}/${version}-large.${ext}`,
    keyMedium: `${mediaId}/${version}-medium.${ext}`,
    keyThumb: `${mediaId}/${version}-thumb.${ext}`,
  }
  const httpMetadata = { contentType: mime, cacheControl: 'public, max-age=31536000, immutable' }
  await Promise.all([
    env.MEDIA.put(keys.keyLarge, files.large, { httpMetadata }),
    env.MEDIA.put(keys.keyMedium, files.medium, { httpMetadata }),
    env.MEDIA.put(keys.keyThumb, files.thumb, { httpMetadata }),
  ])
  return keys
}

/** Toutes les clés R2 d'une image. @param {{ keyLarge: string, keyMedium: string, keyThumb: string }} m */
export function mediaKeys(m) {
  return [m.keyLarge, m.keyMedium, m.keyThumb].filter(Boolean)
}

/** @param {string[]} keys */
export async function deleteObjects(keys) {
  if (keys.length) await env.MEDIA.delete(keys)
}

/** @param {string} id */
export async function getMedia(id) {
  return getDb().select().from(schema.media).where(eq(schema.media.id, id)).get()
}

/** @param {string} id */
export async function getUsages(id) {
  return getDb().select().from(schema.mediaUsage).where(eq(schema.mediaUsage.mediaId, id)).all()
}
