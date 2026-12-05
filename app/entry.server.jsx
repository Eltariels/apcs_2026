import { ServerRouter } from 'react-router'
import { isbot } from 'isbot'
import { renderToReadableStream } from 'react-dom/server'
import { logActivity, logError } from './lib/activity.server.js'
import { getSessionUser } from './lib/session.server.js'

export const streamTimeout = 5_000

export default async function handleRequest(request, responseStatusCode, responseHeaders, routerContext) {
  if (request.method.toUpperCase() === 'HEAD') {
    return new Response(null, { status: responseStatusCode, headers: responseHeaders })
  }

  let shellRendered = false
  const userAgent = request.headers.get('user-agent')

  const body = await renderToReadableStream(<ServerRouter context={routerContext} url={request.url} />, {
    signal: AbortSignal.timeout(streamTimeout + 1000),
    onError(error) {
      responseStatusCode = 500
      if (shellRendered) console.error(error)
    },
  })
  shellRendered = true

  if ((userAgent && isbot(userAgent)) || routerContext.isSpaMode) {
    await body.allReady
  }

  responseHeaders.set('Content-Type', 'text/html')
  return new Response(body, { headers: responseHeaders, status: responseStatusCode })
}

/**
 * Toute erreur attrapée par React Router côté serveur est enregistrée
 * dans le journal d'erreurs (écran « Journal d'erreurs » de l'admin).
 * @type {import('react-router').HandleErrorFunction}
 */
export async function handleError(error, { request }) {
  if (request.signal.aborted) return
  // Les réponses volontaires (404, 403, redirections) ne sont pas des bugs.
  if (error instanceof Response) return
  if (error && typeof error === 'object' && 'status' in error && 'data' in error) return
  // Formulaire envoyé depuis un autre site : bloqué par React Router (protection CSRF).
  // Ce n'est pas un bug mais une tentative suspecte → journal d'activité.
  if (error instanceof Error && /origin/i.test(error.message) && /action/i.test(error.message)) {
    await logActivity(request, {
      action: 'security.csrf_blocked',
      summary: `Formulaire refusé : envoyé depuis un autre site (${request.headers.get('origin') ?? 'origine inconnue'})`,
    }).catch(() => {})
    return
  }
  console.error(error)
  let userId = null
  try { userId = (await getSessionUser(request))?.id ?? null } catch { /* rien */ }
  await logError(request, error, userId)
}
