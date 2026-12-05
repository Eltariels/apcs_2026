import { getDb, schema } from './db.server.js'
import { clientInfo } from './request.server.js'

/**
 * Enregistre une action dans le journal d'activité.
 * Toute modification du CMS doit passer par ici.
 *
 * @param {Request} request
 * @param {{
 *   user?: { id: string, name: string, email: string } | null,
 *   userLabel?: string,
 *   action: string,
 *   entityType?: string,
 *   entityId?: string,
 *   summary: string,
 *   details?: any,
 * }} entry
 */
export async function logActivity(request, entry) {
  const { ip, userAgent } = clientInfo(request)
  await getDb().insert(schema.activityLog).values({
    userId: entry.user?.id ?? null,
    userLabel: entry.userLabel ?? (entry.user ? `${entry.user.name} <${entry.user.email}>` : null),
    action: entry.action,
    entityType: entry.entityType ?? null,
    entityId: entry.entityId ?? null,
    summary: entry.summary,
    details: entry.details ?? null,
    ip,
    userAgent,
    createdAt: Date.now(),
  })
}

/**
 * Enregistre une erreur technique. Ne lève jamais d'exception
 * (une erreur de journalisation ne doit pas casser la page).
 * @param {Request} request
 * @param {unknown} error
 * @param {string | null} [userId]
 */
export async function logError(request, error, userId = null) {
  try {
    const err = error instanceof Error ? error : new Error(String(error))
    const url = new URL(request.url)
    await getDb().insert(schema.errorLog).values({
      userId,
      message: err.message.slice(0, 1000),
      stack: err.stack?.slice(0, 4000) ?? null,
      method: request.method,
      path: url.pathname + url.search,
      createdAt: Date.now(),
    })
  } catch (e) {
    console.error('Impossible d’enregistrer l’erreur :', e)
  }
}
