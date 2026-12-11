import { getDb, schema } from './db.server.js'
import { logActivity, logError } from './activity.server.js'
import { bumpCacheVersion } from './cache.server.js'
import { readSettings } from './settings.server.js'
import { diff } from './diff.js'
import { emptyValues } from '../content/fields.js'
import { PLUGINS, getPlugin } from '../plugins/registry.js'
import { PLUGINS_SERVER } from '../plugins/registry.server.js'

// Extensions : état (actives ou non), réglages, et appels à leur partie serveur.
// Une erreur dans une extension est enregistrée dans le journal d'erreurs
// mais ne casse jamais le site.

const SYSTEME = new Request('https://cron.local/')

/** @typedef {{ enabled: Record<string, boolean>, config: Record<string, Record<string, any>> }} PluginsState */

/** État enregistré, nettoyé. @param {any} value @returns {PluginsState} */
export function pluginsState(value) {
  const enabled = {}
  const config = {}
  for (const p of PLUGINS) {
    enabled[p.id] = !!value?.enabled?.[p.id]
    config[p.id] = { ...emptyValues(p.settings ?? []), ...(value?.config?.[p.id] ?? {}) }
  }
  return { enabled, config }
}

/** Lit l'état des extensions. */
export async function getPluginsState() {
  const { plugins } = await readSettings(['plugins'])
  return { state: pluginsState(plugins?.value), updatedAt: plugins?.updatedAt ?? 0 }
}

/** Identifiants des extensions actives. @param {PluginsState} state */
export function activeIds(state) {
  return PLUGINS.filter((p) => state.enabled[p.id]).map((p) => p.id)
}

/** Enregistre l'état (avec contrôle des modifications simultanées). */
async function enregistrer(state, expectedUpdatedAt) {
  const db = getDb()
  const { plugins } = await readSettings(['plugins'])
  if (expectedUpdatedAt != null && (plugins?.updatedAt ?? 0) !== Number(expectedUpdatedAt)) {
    return { error: 'Quelqu’un a modifié les extensions pendant que vous aviez la page ouverte. Rechargez la page.' }
  }
  const now = Math.max(Date.now(), (plugins?.updatedAt ?? 0) + 1)
  await db.insert(schema.settings).values({ key: 'plugins', value: state, updatedAt: now })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: state, updatedAt: now } })
  await bumpCacheVersion()
  return { ok: true }
}

/** Active ou désactive une extension. */
export async function togglePlugin(request, user, id, on, expectedUpdatedAt) {
  const plugin = getPlugin(id)
  if (!plugin) return { error: 'Extension inconnue.' }
  const { state } = await getPluginsState()
  state.enabled[id] = on
  const r = await enregistrer(state, expectedUpdatedAt)
  if (r.error) return r
  await logActivity(request, {
    user, action: on ? 'plugin.enable' : 'plugin.disable', entityType: 'plugin', entityId: id,
    summary: `${user.name} a ${on ? 'activé' : 'désactivé'} l’extension « ${plugin.nom} »`,
  })
  return { ok: on ? `« ${plugin.nom} » est activée.` : `« ${plugin.nom} » est désactivée.` }
}

/** Enregistre les réglages d'une extension (déjà vérifiés). */
export async function savePluginConfig(request, user, id, values, expectedUpdatedAt) {
  const plugin = getPlugin(id)
  if (!plugin) return { error: 'Extension inconnue.' }
  const { state } = await getPluginsState()
  const avant = state.config[id]
  state.config[id] = values
  const r = await enregistrer(state, expectedUpdatedAt)
  if (r.error) return r
  const libelles = Object.fromEntries((plugin.settings ?? []).map((f) => [f.name, f.label]))
  const changes = diff(avant, values, Object.keys(values))
  await logActivity(request, {
    user, action: 'plugin.settings', entityType: 'plugin', entityId: id,
    summary: `${user.name} a modifié les réglages de l’extension « ${plugin.nom} »`,
    details: Object.keys(changes).length
      ? Object.fromEntries(Object.entries(changes).map(([k, v]) => [libelles[k] ?? k, { avant: String(v.avant ?? '') || '(vide)', apres: String(v.apres ?? '') || '(vide)' }]))
      : undefined,
  })
  return { ok: `Réglages de « ${plugin.nom} » enregistrés.` }
}

/** Appelle une fonction d'extension sans jamais laisser une erreur casser la page. */
async function sansRisque(id, quoi, fn) {
  try {
    return await fn()
  } catch (e) {
    await logError(SYSTEME, new Error(`Extension « ${id} » (${quoi}) : ${e instanceof Error ? e.message : e}`))
    return undefined
  }
}

/**
 * Ce que les extensions actives ajoutent à la mise en page du site.
 * @param {PluginsState} state
 * @returns {Promise<{ actifs: string[], slots: Record<string, { config: any, data: any }> }>}
 */
export async function siteExtras(state) {
  const actifs = activeIds(state)
  const slots = {}
  await Promise.all(actifs.map(async (id) => {
    const p = getPlugin(id)
    if (!p?.site) return
    const charge = PLUGINS_SERVER[id]?.loadSite
    const data = charge ? await sansRisque(id, 'loadSite', () => charge({ config: state.config[id] })) : null
    slots[id] = { config: state.config[id], data: data ?? null }
  }))
  return { actifs, slots }
}

/**
 * Données d'un bloc de page apporté par une extension (null si rien à charger ou extension inactive).
 * @param {any} bloc @param {PluginsState} state
 */
export async function pluginBlockData(bloc, state) {
  const id = String(bloc.type).split('-')[0]
  if (!state.enabled[id]) return undefined
  const charge = PLUGINS_SERVER[id]?.loadBlock?.[bloc.type]
  if (!charge) return undefined
  return sansRisque(id, `bloc ${bloc.type}`, () => charge(bloc, { config: state.config[id] }))
}

/** Tâches de nuit des extensions actives (appelé par le cron quotidien). */
export async function runPluginsDaily() {
  const { state } = await getPluginsState()
  for (const id of activeIds(state)) {
    const tache = PLUGINS_SERVER[id]?.daily
    if (tache) await sansRisque(id, 'daily', () => tache({ config: state.config[id] }))
  }
}
