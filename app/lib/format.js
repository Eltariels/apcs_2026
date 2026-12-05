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
