import { env } from 'cloudflare:workers'
import { fromBase64Url, timingSafeEqual, toBase64Url } from './crypto.server.js'

// Hachage des mots de passe avec PBKDF2-SHA256 (Web Crypto, natif sur Cloudflare).
//
// ⚠️ Le plan gratuit de Cloudflare Workers limite chaque requête à ~10 ms de calcul.
// PBKDF2 est volontairement coûteux : plus il y a d'itérations, plus c'est sûr,
// mais plus la connexion consomme de calcul. Le nombre d'itérations est réglable
// (PASSWORD_ITERATIONS dans wrangler.jsonc) et enregistré dans chaque empreinte :
// on peut l'augmenter plus tard, les mots de passe sont alors re-hachés à la
// connexion suivante (voir needsRehash).
//
// Format stocké : pbkdf2$<itérations>$<sel base64url>$<empreinte base64url>

const encoder = new TextEncoder()

export function configuredIterations() {
  const n = Number(env.PASSWORD_ITERATIONS)
  // Cloudflare refuse plus de 100 000 itérations PBKDF2.
  return Number.isFinite(n) && n >= 10000 ? Math.min(n, 100000) : 25000
}

/** @param {string} password @param {Uint8Array} salt @param {number} iterations */
async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return new Uint8Array(bits)
}

/** @param {string} password */
export async function hashPassword(password) {
  const iterations = configuredIterations()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const hash = await derive(password, salt, iterations)
  return `pbkdf2$${iterations}$${toBase64Url(salt)}$${toBase64Url(hash)}`
}

/** @param {string} password @param {string} stored */
export async function verifyPassword(password, stored) {
  const [algo, iter, salt, hash] = stored.split('$')
  if (algo !== 'pbkdf2' || !iter || !salt || !hash) return false
  const computed = await derive(password, fromBase64Url(salt), Number(iter))
  return timingSafeEqual(computed, fromBase64Url(hash))
}

/** @param {string} stored */
export function needsRehash(stored) {
  return Number(stored.split('$')[1]) !== configuredIterations()
}

/** Règles minimales de mot de passe. Renvoie un message d'erreur ou null. @param {string} password */
export function checkPasswordStrength(password) {
  if (!password || password.length < 10) return 'Le mot de passe doit faire au moins 10 caractères.'
  if (password.length > 200) return 'Le mot de passe est trop long.'
  return null
}

/** Faux hachage pour garder le même temps de réponse quand l'email n'existe pas. */
export async function dummyVerify() {
  await derive('x', new Uint8Array(16), configuredIterations())
  return false
}
