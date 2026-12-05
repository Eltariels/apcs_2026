// Traitement des images DANS LE NAVIGATEUR, avant l'envoi.
// Cloudflare Workers (gratuit) ne peut pas redimensionner d'images : on le fait ici.
// Une photo de téléphone de 8 Mo devient ~300 Ko en WebP.

export const TAILLES = {
  large: { max: 2000, quality: 0.82 },
  medium: { max: 1000, quality: 0.8 },
  thumb: { max: 480, quality: 0.75 },
}

/** Taille maximale du fichier choisi par l'utilisateur (avant traitement). */
export const MAX_ORIGINAL = 40 * 1024 * 1024

/**
 * @param {ImageBitmap} bitmap
 * @param {{ max: number, quality: number }} cible
 * @returns {Promise<{ blob: Blob, width: number, height: number }>}
 */
async function encode(bitmap, cible) {
  const scale = Math.min(1, cible.max / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, width, height)
  const toBlob = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, cible.quality))
  // WebP si le navigateur sait l'encoder, sinon JPEG (anciens Safari).
  let blob = await toBlob('image/webp')
  if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg')
  if (!blob) throw new Error('Impossible de convertir cette image.')
  return { blob, width, height }
}

/**
 * Prépare une image pour l'envoi : deux versions (grande + vignette).
 * @param {File} file
 */
export async function prepareImage(file) {
  if (!file.type.startsWith('image/')) throw new Error(`« ${file.name} » n’est pas une image.`)
  if (file.size > MAX_ORIGINAL) throw new Error(`« ${file.name} » est trop lourde (40 Mo maximum).`)
  let bitmap
  try {
    // imageOrientation : redresse les photos prises au téléphone.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`Le format de « ${file.name} » n’est pas pris en charge (utilisez JPG, PNG ou WebP).`)
  }
  try {
    const large = await encode(bitmap, TAILLES.large)
    const medium = await encode(bitmap, TAILLES.medium)
    const thumb = await encode(bitmap, TAILLES.thumb)
    return { large, medium, thumb }
  } finally {
    bitmap.close()
  }
}

/**
 * Envoie une image au serveur. `replaceId` : remplace une image existante.
 * @param {File} file @param {{ replaceId?: string }} [options]
 */
export async function uploadImage(file, options = {}) {
  const { large, medium, thumb } = await prepareImage(file)
  const ext = large.blob.type === 'image/webp' ? 'webp' : 'jpg'
  const form = new FormData()
  form.append('large', large.blob, `large.${ext}`)
  form.append('medium', medium.blob, `medium.${ext}`)
  form.append('thumb', thumb.blob, `thumb.${ext}`)
  form.append('width', String(large.width))
  form.append('height', String(large.height))
  form.append('originalName', file.name)
  if (options.replaceId) form.append('replaceId', options.replaceId)
  const res = await fetch('/admin/medias/envoyer', { method: 'POST', body: form })
  const json = await res.json().catch(() => null)
  if (res.redirected && res.url.includes('/admin/connexion')) throw new Error('Votre session a expiré : reconnectez-vous.')
  if (!res.ok || !json?.id) throw new Error(json?.error ?? `Échec de l’envoi de « ${file.name} ».`)
  return json
}
