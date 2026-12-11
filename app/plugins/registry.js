// Registre des extensions (plugins) installées.
// Pour installer une extension : créer son dossier dans app/plugins/ puis l'ajouter à la liste ci-dessous.
// Elle apparaît alors dans « Extensions et plugins », où un administrateur peut l'activer.

/** @type {any[]} */
export const PLUGINS = []

/** @param {string} id */
export function getPlugin(id) {
  return PLUGINS.find((p) => p.id === id)
}

/** Blocs de page apportés par les extensions (qu'elles soient actives ou non : le contenu existant reste lisible). */
export function pluginBlocks() {
  return PLUGINS.flatMap((p) => (p.blocks ?? []).map((b) => ({ ...b, plugin: p.id })))
}
