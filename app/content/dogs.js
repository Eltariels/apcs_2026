// Tout ce qui est propre aux fiches chiens (partagé serveur / interface).

/** Situation du chien (distincte du statut de publication de la fiche). */
export const DOG_STATUS = [
  { value: 'adoption', label: 'À l’adoption' },
  { value: 'sos', label: 'S.O.S – urgent' },
  { value: 'retraite', label: 'Panier retraite' },
  { value: 'reserve', label: 'Réservé' },
  { value: 'adopte', label: 'Adopté' },
  { value: 'disparu', label: 'Nous a quittés' },
]

/** Situations affichées sur la page « Adopter », dans cet ordre (les urgences d'abord). */
export const DOG_STATUS_A_ADOPTER = ['sos', 'adoption', 'retraite', 'reserve']

export const DOG_BREEDS = [
  { value: 'colley-long', label: 'Colley à poil long' },
  { value: 'colley-court', label: 'Colley à poil court' },
  { value: 'shetland', label: 'Shetland' },
  { value: 'croise', label: 'Croisé' },
  { value: 'autre', label: 'Autre race' },
]

export const DOG_SEX = [
  { value: 'male', label: 'Mâle' },
  { value: 'femelle', label: 'Femelle' },
]

/** Compatibilités : la valeur par défaut est « à tester ». */
export const COMPATIBILITE = [
  { value: 'a-tester', label: 'À tester / on ne sait pas' },
  { value: 'oui', label: 'Oui' },
  { value: 'non', label: 'Non' },
]

/** @param {{ value: string, label: string }[]} options @param {string} value */
export function optionLabel(options, value) {
  return options.find((o) => o.value === value)?.label ?? ''
}

/**
 * Âge lisible à partir d'une date de naissance « AAAA-MM-JJ ».
 * @param {string} birthDate @param {number} [now]
 * @returns {string} ex. « 3 ans », « 8 mois », « 1 an et demi », ou '' si inconnue
 */
export function ageLabel(birthDate, now = Date.now()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate ?? '')
  if (!m) return ''
  const naissance = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  const today = new Date(now)
  let mois = (today.getUTCFullYear() - naissance.getUTCFullYear()) * 12 + (today.getUTCMonth() - naissance.getUTCMonth())
  if (today.getUTCDate() < naissance.getUTCDate()) mois -= 1
  if (mois < 0) return ''
  if (mois < 1) return 'moins d’un mois'
  if (mois < 12) return `${mois} mois`
  const ans = Math.floor(mois / 12)
  if (ans === 1 && mois % 12 >= 6) return '1 an et demi'
  return `${ans} an${ans > 1 ? 's' : ''}`
}

/** Date du jour à Paris, « AAAA-MM-JJ ». @param {number} [now] */
export function todayParis(now = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(now))
}

/**
 * Règle automatique avant chaque enregistrement d'une fiche chien :
 * quand le chien passe « Adopté », on note la date d'adoption (si elle est vide).
 * @param {Record<string, any>} content @param {number} [now]
 */
export function dogBeforeSave(content, now = Date.now()) {
  if (content.dogStatus === 'adopte' && !content.adoptedAt) return { ...content, adoptedAt: todayParis(now) }
  return content
}
