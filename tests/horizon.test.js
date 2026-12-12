import { describe, expect, it } from 'vitest'
import { CORE_BLOCKS, getBlockType } from '../app/content/blocks.js'
import { cleanValue, incompleteBlocks } from '../app/content/fields.js'
import { homeBlocks, homePage } from '../app/content/modele.js'
import { DEFAULT_MENUS, MENUS, withMenuDefaults } from '../app/content/menus.js'
import { CONTENT_TYPES } from '../app/content/types.js'
import { signeArticle } from '../app/components/site/Article.jsx'
import { elision } from '../app/components/site/SiteLayout.jsx'
import { dogInfos } from '../app/components/site/Dog.jsx'

// Site public « Horizon bleu » : modèle de page d'accueil, menus, petites règles d'affichage.

const champBlocs = CONTENT_TYPES.page.fields.find((f) => f.name === 'blocks')

describe('page d’accueil du modèle', () => {
  it('reprend les 8 sections de la maquette, dans l’ordre', () => {
    expect(homeBlocks().map((b) => b.type)).toEqual(['hero', 'engagements', 'presentation', 'chiens', 'actions', 'actualites', 'appel', 'coordonnees'])
  })
  it('est complète et passe le nettoyage sans rien perdre', () => {
    const blocs = homeBlocks()
    expect(incompleteBlocks(blocs, getBlockType)).toEqual([])
    const { value, error } = cleanValue(champBlocs, blocs, { blockTypes: getBlockType })
    expect(error).toBeUndefined()
    expect(value).toEqual(blocs)
  })
  it('a les textes de la maquette', () => {
    const [hero, , presentation, chiens] = homeBlocks()
    expect(hero.title).toBe('Une seconde chance.')
    expect(hero.titleItalic).toBe('Toute une vie.')
    expect(presentation.title).toBe('À leurs côtés.\nÀ chaque étape.')
    expect(chiens.layout).toBe('vedette')
    expect(chiens.count).toBe('1')
    expect(homePage().hideTitle).toBe(true)
  })
  it('les identifiants des blocs sont uniques et valides', () => {
    const ids = homeBlocks().map((b) => b.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]{4,12}$/)
  })
  it('chaque bloc « section » a une description et des champs', () => {
    for (const b of CORE_BLOCKS.filter((x) => x.section)) {
      expect(b.description.length).toBeGreaterThan(10)
      expect(b.fields.length).toBeGreaterThan(0)
    }
  })
})

describe('menus du bas de page', () => {
  it('ont deux colonnes et une ligne de petits liens', () => {
    expect(MENUS.map((m) => m.id)).toEqual(['principal', 'rencontrer', 'engager', 'legal'])
    expect(withMenuDefaults(null)).toEqual(DEFAULT_MENUS)
  })
  it('gardent les liens de l’ancien menu « pied »', () => {
    const m = withMenuDefaults({ principal: [], pied: [{ label: 'Mentions légales', url: '/mentions-legales' }] })
    expect(m.legal).toEqual([{ label: 'Mentions légales', url: '/mentions-legales' }])
    expect(m.principal).toEqual([])
  })
})

describe('petites règles d’affichage', () => {
  it('élide « le » devant une voyelle : « Appeler l’APCS »', () => {
    expect(elision('APCS')).toBe('l’APCS')
    expect(elision('Refuge du Nord')).toBe('Refuge du Nord')
  })
  it('choisit le grand signe des petites cartes du journal', () => {
    expect(signeArticle({ title: '5 façons d’aider nos petits protégés' })).toBe('05')
    expect(signeArticle({ title: 'Prêt à adopter ? Les bonnes questions' })).toBe('?')
    expect(signeArticle({ title: 'Urgent : Max', category: 'sos' })).toBe('!')
    expect(signeArticle({ title: 'La belle vie d’Orton' })).toBe('“')
  })
  it('résume un chien en une ligne', () => {
    expect(dogInfos({ race: 'colley-long', color: 'tricolore', sex: 'male', birthDate: '' })).toBe('Colley à poil long · Tricolore · Mâle')
  })
})
