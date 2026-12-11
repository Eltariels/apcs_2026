// Partie serveur de l'extension « Bandeau d'annonce ».
import { bumpCacheVersion } from '../../lib/cache.server.js'
import { todayParis } from '../../content/dogs.js'

export default {
  /**
   * Chaque nuit : si le bandeau vient d'expirer, on rafraîchit les pages en cache
   * pour qu'il disparaisse partout dès le matin.
   */
  async daily({ config }) {
    if (!config?.until) return
    const hier = todayParis(Date.now() - 86400000)
    if (config.until === hier) await bumpCacheVersion()
  },
}
