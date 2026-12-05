// Petites fonctions de cryptographie basées sur Web Crypto (natif sur Cloudflare).

const encoder = new TextEncoder()

/** @param {Uint8Array} bytes */
export function toBase64Url(bytes) {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** @param {string} str */
export function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4)
  const bin = atob(b64)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

/** Jeton aléatoire (32 octets) encodé en base64url. */
export function randomToken(size = 32) {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(size)))
}

/** Empreinte SHA-256 en hexadécimal. @param {string} value */
export async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Comparaison en temps constant. @param {Uint8Array} a @param {Uint8Array} b */
export function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}
