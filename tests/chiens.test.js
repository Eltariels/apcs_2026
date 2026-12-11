import { describe, expect, it } from 'vitest'
import { ageLabel, dogBeforeSave, todayParis } from '../app/content/dogs.js'
import { CONTENT_TYPES, serializableType } from '../app/content/types.js'
import { emptyContent, missingRequired, parseContent } from '../app/lib/content.server.js'

const NOW = Date.parse('2026-12-11T10:00:00Z')
const chien = CONTENT_TYPES.chien
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

describe('âge calculé automatiquement', () => {
  it('en mois avant un an, puis en années', () => {
    expect(ageLabel('2026-04-11', NOW)).toBe('8 mois')
    expect(ageLabel('2025-12-12', NOW)).toBe('11 mois')
    expect(ageLabel('2025-12-11', NOW)).toBe('1 an')
    expect(ageLabel('2025-05-01', NOW)).toBe('1 an et demi')
    expect(ageLabel('2023-06-01', NOW)).toBe('3 ans')
    expect(ageLabel('2026-12-01', NOW)).toBe('moins d’un mois')
  })
  it('vide si la date est absente, invalide ou dans le futur', () => {
    expect(ageLabel('', NOW)).toBe('')
    expect(ageLabel('n’importe quoi', NOW)).toBe('')
    expect(ageLabel('2027-01-01', NOW)).toBe('')
  })
})

describe('règle automatique : date d’adoption', () => {
  it('notée quand le chien passe « Adopté »', () => {
    expect(dogBeforeSave({ dogStatus: 'adopte', adoptedAt: '' }, NOW).adoptedAt).toBe('2026-12-11')
  })
  it('ne remplace pas une date déjà saisie, ne touche pas aux autres situations', () => {
    expect(dogBeforeSave({ dogStatus: 'adopte', adoptedAt: '2026-01-02' }, NOW).adoptedAt).toBe('2026-01-02')
    expect(dogBeforeSave({ dogStatus: 'adoption', adoptedAt: '' }, NOW).adoptedAt).toBe('')
  })
  it('utilise la date de Paris (minuit passé à Paris = jour suivant)', () => {
    expect(todayParis(Date.parse('2026-12-11T23:30:00Z'))).toBe('2026-12-12')
  })
})

describe('saisie d’une fiche chien', () => {
  it('lit les cases à cocher, les dates et la galerie (sans doublon, dans l’ordre)', () => {
    const f = new FormData()
    f.set('title', 'Orton')
    f.set('dogStatus', 'sos')
    f.set('sterilized', '1')
    f.set('birthDate', '2023-06-01')
    f.set('adoptedAt', 'pas une date')
    for (const v of [id(2), id(1), id(2), 'pirate']) f.append('gallery', v)
    const { content, errors } = parseContent(chien, f)
    expect(content.sterilized).toBe(true)
    expect(content.vaccinated).toBe(false)
    expect(content.birthDate).toBe('2023-06-01')
    expect(content.adoptedAt).toBe('')
    expect(errors.adoptedAt).toBeTruthy()
    expect(content.gallery).toEqual([id(2), id(1)])
    expect(content.okCats).toBe('a-tester')
  })
  it('limite la galerie à 20 photos', () => {
    const f = new FormData()
    for (let i = 1; i <= 25; i++) f.append('gallery', id(i))
    const { content, errors } = parseContent(chien, f)
    expect(content.gallery).toHaveLength(20)
    expect(errors.gallery).toBeTruthy()
  })
  it('exige le nom et la photo principale pour publier', () => {
    expect(Object.keys(missingRequired(chien, emptyContent(chien)))).toEqual(['title', 'cover'])
  })
  it('une fiche vide a des valeurs par défaut cohérentes', () => {
    const c = emptyContent(chien)
    expect(c.gallery).toEqual([])
    expect(c.sterilized).toBe(false)
    expect(c.dogStatus).toBe('adoption')
  })
})

describe('types de contenus', () => {
  it('la version envoyée au navigateur ne contient pas de fonction', () => {
    const t = serializableType(chien)
    expect(t.beforeSave).toBeUndefined()
    expect(JSON.stringify(t)).toContain('dogStatus')
  })
})
