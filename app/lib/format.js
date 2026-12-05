// Petites fonctions d'affichage, utilisables côté serveur et navigateur.

/** Adresse publique d'un fichier de la médiathèque. @param {string} key */
export function mediaUrl(key) {
  return `/media/${key}`
}

/** Formate un poids en Ko / Mo. @param {number} bytes */
export function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`
}

/**
 * @typedef {{ keyLarge: string, keyMedium?: string, keyThumb: string, width: number, height: number,
 *   focalX?: number, focalY?: number, alt?: string }} MediaLike
 */

/** Largeur réelle d'une variante (la grande fait `width`, les autres sont réduites). */
function variantWidth(m, max) {
  return Math.round(m.width * Math.min(1, max / Math.max(m.width, m.height)))
}

/**
 * Attributs d'une image responsive : le navigateur choisit la bonne taille
 * selon l'écran (un téléphone ne télécharge pas la version 2000 px).
 * @param {MediaLike} m
 * @param {string} [sizes] ex. "(min-width: 1024px) 50vw, 100vw"
 */
export function imageProps(m, sizes = '100vw') {
  const candidates = [
    [m.keyThumb, variantWidth(m, 480)],
    [m.keyMedium, variantWidth(m, 1000)],
    [m.keyLarge, m.width],
  ].filter(([k]) => k)
  // On évite les doublons quand l'image d'origine est petite.
  const seen = new Set()
  const srcSet = candidates
    .filter(([, w]) => (seen.has(w) ? false : (seen.add(w), true)))
    .map(([k, w]) => `${mediaUrl(k)} ${w}w`).join(', ')
  return {
    src: mediaUrl(m.keyMedium || m.keyLarge),
    srcSet,
    sizes,
    width: m.width,
    height: m.height,
    alt: m.alt ?? '',
    style: { objectPosition: focalPosition(m) },
  }
}

/** Position CSS du point d'intérêt (pour object-fit: cover). @param {MediaLike} m */
export function focalPosition(m) {
  return `${m.focalX ?? 50}% ${m.focalY ?? 50}%`
}
