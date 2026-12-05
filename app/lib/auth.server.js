import { redirect } from 'react-router'
import { and, count, eq, gt, or } from 'drizzle-orm'
import { userContext } from './context.js'
import { getSessionUser } from './session.server.js'
import { assertSameOrigin, clientInfo } from './request.server.js'
import { can } from './permissions.js'
import { getDb, schema } from './db.server.js'

/**
 * Middleware de l'admin : exige un compte connecté et actif,
 * le rend disponible via context.get(userContext).
 * @type {import('react-router').MiddlewareFunction}
 */
export async function requireUserMiddleware({ request, context }) {
  assertSameOrigin(request)
  const user = await getSessionUser(request)
  if (!user) {
    const url = new URL(request.url)
    const retour = url.pathname + url.search
    throw redirect(`/admin/connexion?retour=${encodeURIComponent(retour)}`)
  }
  context.set(userContext, user)
}

/** Récupère le compte posé par le middleware. */
export function currentUser(context) {
  const user = context.get(userContext)
  if (!user) throw redirect('/admin/connexion')
  return user
}

/**
 * Vérifie une permission, sinon page « accès refusé ».
 * @param {any} context @param {string} permission
 */
export function requirePermission(context, permission) {
  const user = currentUser(context)
  if (!can(user, permission)) {
    throw new Response('Vous n’avez pas la permission d’accéder à cette page.', { status: 403 })
  }
  return user
}

// --- Limitation des tentatives de connexion -----------------------------------

const WINDOW = 15 * 60 * 1000
const MAX_FAILURES = 5

/**
 * Trop d'échecs récents pour cet email ou cette adresse IP ?
 * S'appuie sur le journal d'activité (action "auth.login_failed").
 * @param {Request} request @param {string} email
 */
export async function tooManyLoginFailures(request, email) {
  const { ip } = clientInfo(request)
  const since = Date.now() - WINDOW
  const conditions = [eq(schema.activityLog.entityId, email)]
  if (ip) conditions.push(eq(schema.activityLog.ip, ip))
  const row = await getDb()
    .select({ n: count() })
    .from(schema.activityLog)
    .where(and(
      eq(schema.activityLog.action, 'auth.login_failed'),
      gt(schema.activityLog.createdAt, since),
      or(...conditions),
    ))
    .get()
  return (row?.n ?? 0) >= MAX_FAILURES
}
