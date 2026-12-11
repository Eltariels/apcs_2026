// Menus du site (haut de page et bas de page), modifiables dans « Menus ».
// Partagé serveur / interface.

import { normalizeLink } from './fields.js'

export const MENUS = [
  { id: 'principal', label: 'Menu du haut', hint: 'Les rubriques principales, en haut de chaque page. 6 au maximum pour rester lisible.', max: 6 },
  { id: 'pied', label: 'Menu du bas de page', hint: 'Liens secondaires : mentions légales, contact, archives…', max: 12 },
]

/** Pages toujours présentes sur le site (proposées dans la liste des destinations). */
export const PAGES_FIXES = [
  { url: '/', label: 'Accueil' },
  { url: '/adopter', label: 'Chiens à l’adoption' },
  { url: '/nos-adoptes', label: 'Nos adoptés' },
  { url: '/ils-nous-ont-quittes', label: 'Ils nous ont quittés' },
  { url: '/actualites', label: 'Actualités' },
  { url: '/actualites/archives', label: 'Archives des actualités' },
]

/** Menus utilisés tant que personne ne les a modifiés. */
export const DEFAULT_MENUS = {
  principal: [
    { label: 'Adopter', url: '/adopter' },
    { label: 'Nos adoptés', url: '/nos-adoptes' },
    { label: 'Actualités', url: '/actualites' },
  ],
  pied: [
    { label: 'Ils nous ont quittés', url: '/ils-nous-ont-quittes' },
    { label: 'Archives des actualités', url: '/actualites/archives' },
  ],
}

/** Menus complétés par les valeurs par défaut. @param {any} stored */
export function withMenuDefaults(stored) {
  const out = {}
  for (const m of MENUS) out[m.id] = Array.isArray(stored?.[m.id]) ? stored[m.id] : DEFAULT_MENUS[m.id]
  return out
}

/**
 * Nettoie les menus envoyés par le formulaire (JSON).
 * @param {any} raw @returns {{ value: Record<string, { label: string, url: string }[]>, errors: string[] }}
 */
export function cleanMenus(raw) {
  let obj = raw
  if (typeof raw === 'string') { try { obj = JSON.parse(raw) } catch { obj = {} } }
  const value = {}
  const errors = []
  for (const m of MENUS) {
    const liste = Array.isArray(obj?.[m.id]) ? obj[m.id] : []
    value[m.id] = []
    liste.forEach((item, i) => {
      const label = String(item?.label ?? '').trim().slice(0, 40)
      const url = normalizeLink(String(item?.url ?? ''))
      if (!label && !String(item?.url ?? '').trim()) return // ligne vide : ignorée
      if (!label) errors.push(`${m.label}, lien ${i + 1} : le texte est vide.`)
      else if (!url) errors.push(`${m.label}, « ${label} » : la destination n’est pas valide.`)
      else value[m.id].push({ label, url })
    })
    if (value[m.id].length > m.max) errors.push(`${m.label} : ${m.max} liens au maximum.`)
  }
  return { value, errors }
}
