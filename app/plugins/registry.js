// Registre des extensions (plugins) installées — partie commune serveur / navigateur.
//
// Installer une extension :
//   1. créer son dossier dans app/plugins/ (voir app/plugins/bandeau pour un exemple complet) ;
//   2. l'ajouter à la liste PLUGINS ci-dessous (et à registry.server.js si elle a une partie serveur) ;
//   3. l'activer dans le back-office : « Extensions et plugins ».
// Le guide complet est dans le README (section « Créer une extension »).

import bandeau from './bandeau/index.jsx'
import compteur from './compteur/index.jsx'

/**
 * @typedef {{
 *   id: string, nom: string, description: string, version: string, auteur?: string,
 *   settings?: import('../content/fields.js').FieldDef[],
 *   blocks?: (import('../content/blocks.js').BlockType & { Render: any })[],
 *   site?: { avantEntete?: any, piedDePage?: any },
 * }} Plugin
 *
 * - settings : réglages de l'extension (mêmes types de champs que partout dans le CMS)
 * - blocks   : blocs de page supplémentaires ; leur identifiant commence par celui de l'extension
 * - site     : composants ajoutés à la mise en page du site (reçoivent { config, data })
 */

/** @type {Plugin[]} */
export const PLUGINS = [bandeau, compteur]

// Vérifications au démarrage : une extension mal déclarée est signalée tout de suite.
for (const p of PLUGINS) {
  if (!/^[a-z][a-z0-9-]{1,30}$/.test(p.id)) throw new Error(`Extension : identifiant invalide « ${p.id} »`)
  if (PLUGINS.filter((x) => x.id === p.id).length > 1) throw new Error(`Extension : identifiant en double « ${p.id} »`)
  for (const b of p.blocks ?? []) {
    if (!b.id.startsWith(`${p.id}-`)) throw new Error(`Extension ${p.id} : le bloc « ${b.id} » doit commencer par « ${p.id}- »`)
    if (typeof b.Render !== 'function') throw new Error(`Extension ${p.id} : le bloc « ${b.id} » n’a pas de composant Render`)
  }
}

/** @param {string} id */
export function getPlugin(id) {
  return PLUGINS.find((p) => p.id === id)
}

/** Blocs de page apportés par les extensions (actives ou non : le contenu existant reste lisible). */
export function pluginBlocks() {
  return PLUGINS.flatMap((p) => (p.blocks ?? []).map((b) => ({ ...b, plugin: p.id })))
}
