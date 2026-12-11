import { readSettings, withSiteDefaults } from './settings.server.js'
import { mediaMap } from './public.server.js'
import { pluginsState, siteExtras } from './plugins.server.js'
import { withMenuDefaults } from '../content/menus.js'

/**
 * Tout ce dont la mise en page du site a besoin : réglages, menus, logo,
 * et ce qu'ajoutent les extensions actives (bandeau…).
 * @returns {Promise<import('../components/site/SiteLayout.jsx').Chrome>}
 */
export async function getSiteChrome() {
  const lus = await readSettings(['site', 'menus', 'plugins'])
  const site = withSiteDefaults(lus.site?.value)
  const [logos, extras] = await Promise.all([
    site.logo ? mediaMap([site.logo]) : {},
    siteExtras(pluginsState(lus.plugins?.value)),
  ])
  return { site, menus: withMenuDefaults(lus.menus?.value), logo: logos[site.logo] ?? null, extras }
}
