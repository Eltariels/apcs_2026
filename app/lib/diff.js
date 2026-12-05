/**
 * Différences entre deux objets, pour le journal d'activité.
 * @param {Record<string, any>} before @param {Record<string, any>} after @param {string[]} keys
 * @returns {Record<string, { avant: any, apres: any }>}
 */
export function diff(before, after, keys) {
  /** @type {Record<string, { avant: any, apres: any }>} */
  const out = {}
  for (const k of keys) {
    const a = before[k]
    const b = after[k]
    if (JSON.stringify(a) !== JSON.stringify(b)) out[k] = { avant: a ?? null, apres: b ?? null }
  }
  return out
}
