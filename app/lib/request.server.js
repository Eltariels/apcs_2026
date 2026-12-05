/** Infos sur le visiteur, pour les journaux. @param {Request} request */
export function clientInfo(request) {
  return {
    ip: request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? null,
    userAgent: request.headers.get('user-agent')?.slice(0, 300) ?? null,
  }
}

/**
 * Protection CSRF : un formulaire envoyé (POST…) doit venir du site lui-même.
 * Les cookies sont déjà en SameSite=Lax ; ceci est une sécurité en plus.
 * @param {Request} request
 */
export function assertSameOrigin(request) {
  if (request.method === 'GET' || request.method === 'HEAD') return
  const origin = request.headers.get('origin')
  if (!origin) return // anciens navigateurs : SameSite=Lax protège déjà
  if (new URL(origin).host !== new URL(request.url).host) {
    throw new Response('Requête refusée (origine invalide).', { status: 403 })
  }
}
