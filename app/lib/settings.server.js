import { inArray } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { logActivity } from './activity.server.js'
import { bumpCacheVersion } from './cache.server.js'
import { diff } from './diff.js'
import { emptyValues } from '../content/fields.js'
import { SITE_SETTINGS } from '../content/settings.js'
import { withMenuDefaults } from '../content/menus.js'
import { mediaMap } from './public.server.js'

// Réglages enregistrés dans la table « settings » (une ligne JSON par groupe : site, menus…).

/**
 * Lit plusieurs groupes de réglages en une seule requête.
 * @param {string[]} keys @returns {Promise<Record<string, { value: any, updatedAt: number } | undefined>>}
 */
export async function readSettings(keys) {
  const rows = await getDb().select().from(schema.settings).where(inArray(schema.settings.key, keys)).all()
  return Object.fromEntries(rows.map((r) => [r.key, { value: r.value, updatedAt: r.updatedAt }]))
}

/** Réglages du site, complétés par les valeurs par défaut. @param {any} [stored] */
export function withSiteDefaults(stored) {
  const defaut = emptyValues(SITE_SETTINGS)
  return { ...defaut, ...(stored && typeof stored === 'object' ? stored : {}) }
}

/** Réglages du site (coordonnées…). */
export async function getSiteSettings() {
  const { site } = await readSettings(['site'])
  return withSiteDefaults(site?.value)
}

/**
 * Enregistre un groupe de réglages, avec protection contre les modifications simultanées
 * (`expectedUpdatedAt` = date de la version affichée à l'écran), journal et mise à jour du site.
 * @param {Request} request @param {any} user @param {string} key @param {Record<string, any>} values
 * @param {{ expectedUpdatedAt?: number | null, label: string, action: string, fieldLabels?: Record<string, string> }} opts
 */
export async function saveSettings(request, user, key, values, { expectedUpdatedAt = null, label, action, fieldLabels = {} }) {
  const db = getDb()
  const actuel = (await readSettings([key]))[key]
  if (expectedUpdatedAt != null && (actuel?.updatedAt ?? 0) !== Number(expectedUpdatedAt)) {
    return { conflict: true, error: 'Quelqu’un a modifié ces réglages pendant que vous les aviez ouverts. Rechargez la page (copiez d’abord vos changements si besoin).' }
  }
  const now = Math.max(Date.now(), (actuel?.updatedAt ?? 0) + 1)
  await db.insert(schema.settings).values({ key, value: values, updatedAt: now })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: values, updatedAt: now } })
  await bumpCacheVersion()

  // Journal : uniquement les champs qui ont changé, avec un nom lisible.
  const avant = actuel?.value ?? {}
  const changes = diff(avant, values, [...new Set([...Object.keys(avant), ...Object.keys(values)])])
  const details = Object.fromEntries(Object.entries(changes).map(([k, v]) => [fieldLabels[k] ?? k, resumer(v)]))
  await logActivity(request, {
    user, action, entityType: 'settings', entityId: key,
    summary: `${user.name} a modifié ${label}`,
    details: Object.keys(details).length ? details : undefined,
  })
  return { ok: 'Réglages enregistrés. Le site est à jour.', updatedAt: now }
}

/** Valeurs lisibles dans le journal (pas de gros objets). */
function resumer({ avant, apres }) {
  const court = (v) => (v == null || v === '' ? '(vide)' : typeof v === 'object' ? '(modifié)' : String(v).slice(0, 200))
  return { avant: court(avant), apres: court(apres) }
}

/**
 * Tout ce dont la mise en page du site a besoin (réglages, menus, logo), en deux requêtes au plus.
 * @returns {Promise<import('../components/site/SiteLayout.jsx').Chrome>}
 */
export async function getSiteChrome() {
  const lus = await readSettings(['site', 'menus'])
  const site = withSiteDefaults(lus.site?.value)
  const logo = site.logo ? (await mediaMap([site.logo]))[site.logo] ?? null : null
  return { site, menus: withMenuDefaults(lus.menus?.value), logo }
}

/** Identifiant de la page choisie comme page d'accueil (ou null). */
export async function getHomePageId() {
  const { accueil } = await readSettings(['accueil'])
  return typeof accueil?.value?.pageId === 'string' ? accueil.value.pageId : null
}
