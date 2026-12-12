import { createRequestHandler } from 'react-router'
import { getCacheVersion } from '../app/lib/cache.server.js'
import { publishDueEntries } from '../app/lib/content.server.js'
import { createBackup, runCleanup } from '../app/lib/maintenance.server.js'
import { runPluginsDaily } from '../app/lib/plugins.server.js'

const requestHandler = createRequestHandler(
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
)

/**
 * Peut-on servir cette requête depuis le cache ?
 * Uniquement les pages publiques, pour les visiteurs non connectés.
 * @param {Request} request
 */
function cacheable(request) {
  if (request.method !== 'GET') return false
  const url = new URL(request.url)
  if (/^\/(admin|media|__|@|assets)/.test(url.pathname) || url.pathname.endsWith('.data')) return false
  return !(request.headers.get('cookie') ?? '').includes('apcs_session=')
}

export default {
  /**
   * @param {Request} request
   * @param {any} env
   * @param {ExecutionContext} ctx
   */
  async fetch(request, env, ctx) {
    // En développement, pas de cache : on voit tout de suite chaque modification du code.
    if (import.meta.env.DEV || !cacheable(request)) return requestHandler(request)

    // Le numéro de version du contenu fait partie de la clé : chaque publication
    // rend toutes les anciennes pages obsolètes, dans tous les datacenters.
    // L'identifiant de la version du code aussi : chaque mise en ligne repart d'un cache vide.
    // (Le cache n'est actif que sur un domaine personnalisé, pas sur *.workers.dev.)
    const cache = caches.default
    const url = new URL(request.url)
    url.searchParams.set('__v', `${await getCacheVersion()}-${__APCS_BUILD__}`)
    const cleCache = new Request(url.toString(), { method: 'GET' })
    const enCache = await cache.match(cleCache)
    if (enCache) {
      const hit = new Response(enCache.body, enCache)
      hit.headers.set('X-Apcs-Cache-Status', 'HIT') // pratique pour vérifier que le cache fonctionne
      return hit
    }

    const response = await requestHandler(request)
    if (response.status === 200 && response.headers.get('X-Apcs-Cache') === 'public') {
      ctx.waitUntil(cache.put(cleCache, response.clone()))
    }
    return response
  },

  /**
   * Tâches automatiques (horaires dans wrangler.jsonc → triggers.crons).
   * @param {ScheduledController} controller
   * @param {any} env
   * @param {ExecutionContext} ctx
   */
  async scheduled(controller, env, ctx) {
    switch (controller.cron) {
      case '*/5 * * * *': // publications programmées
        ctx.waitUntil(publishDueEntries())
        break
      case '30 2 * * *': // nettoyage quotidien + tâches de nuit des extensions
        ctx.waitUntil(runCleanup().then(() => runPluginsDaily()))
        break
      case '0 3 * * 1': // sauvegarde hebdomadaire (lundi)
        ctx.waitUntil(createBackup('automatique'))
        break
    }
  },
}
