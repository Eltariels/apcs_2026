import { and, eq, gt, lt } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { randomToken, sha256 } from './crypto.server.js'
import { clientInfo } from './request.server.js'

// Sessions stockées en base. Le cookie contient un jeton aléatoire ;
// la base n'en garde que l'empreinte SHA-256 (un vol de la base ne permet
// donc pas de se connecter).

const COOKIE = 'apcs_session'
const DAY = 24 * 60 * 60 * 1000
const SESSION_DURATION = 30 * DAY
/** On prolonge la session si elle expire dans moins de 15 jours. */
const RENEW_BEFORE = 15 * DAY

/** @param {Request} request */
function readToken(request) {
  const header = request.headers.get('cookie') ?? ''
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === COOKIE) return decodeURIComponent(v.join('='))
  }
  return null
}

/** @param {Request} request @param {string} value @param {number} maxAgeSeconds */
function cookieHeader(request, value, maxAgeSeconds) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : ''
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`
}

/**
 * Crée une session et renvoie l'en-tête Set-Cookie à ajouter à la réponse.
 * @param {Request} request @param {string} userId
 */
export async function createSession(request, userId) {
  const token = randomToken()
  const now = Date.now()
  const { ip, userAgent } = clientInfo(request)
  await getDb().insert(schema.sessions).values({
    id: await sha256(token),
    userId,
    expiresAt: now + SESSION_DURATION,
    createdAt: now,
    ip,
    userAgent,
  })
  return cookieHeader(request, token, SESSION_DURATION / 1000)
}

/**
 * Renvoie le compte connecté (avec ses permissions) ou null.
 * @param {Request} request
 * @returns {Promise<import('./context.js').CurrentUser | null>}
 */
export async function getSessionUser(request) {
  const token = readToken(request)
  if (!token) return null
  const db = getDb()
  const id = await sha256(token)
  const now = Date.now()
  const row = await db
    .select({
      sessionId: schema.sessions.id,
      expiresAt: schema.sessions.expiresAt,
      id: schema.users.id,
      email: schema.users.email,
      name: schema.users.name,
      status: schema.users.status,
      roleId: schema.users.roleId,
      roleName: schema.roles.name,
      permissions: schema.roles.permissions,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .innerJoin(schema.roles, eq(schema.users.roleId, schema.roles.id))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, now)))
    .get()
  if (!row || row.status !== 'active') return null

  // Session glissante : on la prolonge si elle expire bientôt.
  if (row.expiresAt - now < RENEW_BEFORE) {
    await db.update(schema.sessions).set({ expiresAt: now + SESSION_DURATION }).where(eq(schema.sessions.id, id))
  }
  const { sessionId, expiresAt, ...user } = row
  return { ...user, permissions: Array.isArray(user.permissions) ? user.permissions : [] }
}

/** Supprime la session courante. Renvoie l'en-tête Set-Cookie qui efface le cookie. @param {Request} request */
export async function destroySession(request) {
  const token = readToken(request)
  if (token) await getDb().delete(schema.sessions).where(eq(schema.sessions.id, await sha256(token)))
  return cookieHeader(request, '', 0)
}

/** Déconnecte un compte partout (désactivation, changement de mot de passe…). @param {string} userId */
export async function destroyUserSessions(userId) {
  await getDb().delete(schema.sessions).where(eq(schema.sessions.userId, userId))
}

/** Ménage des sessions expirées. */
export async function purgeExpiredSessions() {
  await getDb().delete(schema.sessions).where(lt(schema.sessions.expiresAt, Date.now()))
}
