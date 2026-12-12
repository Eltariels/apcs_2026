// Menus du site (haut de page et bas de page), modifiables dans « Menus ».
// Partagé serveur / interface.

import { normalizeLink } from './fields.js'

export const MENUS = [
  { id: 'principal', label: 'Menu du haut', hint: 'Les rubriques principales, en haut de chaque page. 6 au maximum pour rester lisible.', max: 6 },
  { id: 'rencontrer', label: 'Bas de page – colonne « Rencontrer »', titre: 'Rencontrer', hint: 'Les liens vers les chiens.', max: 6 },
  { id: 'engager', label: 'Bas de page – colonne « S’engager »', titre: 'S’engager', hint: 'Les façons d’aider l’association.', max: 6 },
  { id: 'legal', label: 'Tout en bas de la page', hint: 'Petits liens : mentions légales, archives…', max: 4 },
]

/** Pages toujours présentes sur le site (proposées dans la liste des destinations). */
export const PAGES_FIXES = [
  { url: '/', label: 'Accueil' },
  { url: '/adopter', label: 'Chiens à l’adoption' },
  { url: '/panier-retraite', label: 'Panier retraite' },
  { url: '/nos-adoptes', label: 'Nos adoptés' },
  { url: '/ils-nous-ont-quittes', label: 'Ils nous ont quittés' },
  { url: '/actualites', label: 'Le journal (actualités)' },
  { url: '/actualites/archives', label: 'Archives du journal' },
  { url: '/faire-un-don', label: 'Faire un don' },
  { url: '/contact', label: 'Contact' },
  { url: '/mentions-legales', label: 'Mentions légales' },
]

/** Menus utilisés tant que personne ne les a modifiés. */
export const DEFAULT_MENUS = {
  principal: [
    { label: 'Adopter', url: '/adopter' },
    { label: 'Nous aider', url: '/faire-un-don' },
    { label: 'Le journal', url: '/actualites' },
    { label: 'Contact', url: '/contact' },
  ],
  rencontrer: [
    { label: 'Nos chiens à l’adoption', url: '/adopter' },
    { label: 'Nos adoptés', url: '/nos-adoptes' },
    { label: 'Panier Retraite', url: '/panier-retraite' },
  ],
  engager: [
    { label: 'Famille d’accueil', url: '/contact' },
    { label: 'Adhérer à l’APCS', url: '/contact' },
    { label: 'Faire un don', url: '/faire-un-don' },
  ],
  legal: [
    { label: 'Mentions légales', url: '/mentions-legales' },
    { label: 'Archives', url: '/actualites/archives' },
  ],
}

/** Menus complétés par les valeurs par défaut. @param {any} stored */
export function withMenuDefaults(stored) {
  const out = {}
  for (const m of MENUS) out[m.id] = Array.isArray(stored?.[m.id]) ? stored[m.id] : DEFAULT_MENUS[m.id]
  // Ancienne version (un seul menu « pied ») : ses liens passent tout en bas de la page.
  if (Array.isArray(stored?.pied) && !Array.isArray(stored?.legal)) out.legal = stored.pied.slice(0, 4)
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
