import { describe, expect, it } from 'vitest'
import { cleanValue, emptyValues, imagesUsed, incompleteBlocks, missingFields, normalizeLink, telHref } from '../app/content/fields.js'
import { getBlockType, youtubeId } from '../app/content/blocks.js'
import { cleanMenus, withMenuDefaults, DEFAULT_MENUS } from '../app/content/menus.js'
import { SITE_SETTINGS } from '../app/content/settings.js'

const IMG = '11111111-2222-3333-4444-555555555555'
const IMG2 = '66666666-2222-3333-4444-555555555555'
const champ = (type, extra = {}) => ({ name: 'x', label: 'X', type, ...extra })

describe('téléphones et liens', () => {
  it('transforme un numéro français en lien international', () => {
    expect(telHref('06 80 24 86 54')).toBe('tel:+33680248654')
    expect(telHref('06.87.01.41.35')).toBe('tel:+33687014135')
    expect(telHref('+33 6 80 24 86 54')).toBe('tel:+33680248654')
  })
  it('accepte les numéros valides et refuse le reste', () => {
    expect(cleanValue(champ('tel'), ' 06 80 24 86 54 ').value).toBe('06 80 24 86 54')
    expect(cleanValue(champ('tel'), 'appelez-moi').error).toBeTruthy()
    expect(cleanValue(champ('tel'), '').error).toBeUndefined()
  })
  it('valide les emails et les adresses web', () => {
    expect(cleanValue(champ('email'), 'Contact@APCS.fr').value).toBe('contact@apcs.fr')
    expect(cleanValue(champ('email'), 'pas un email').error).toBeTruthy()
    expect(cleanValue(champ('url'), 'www.facebook.com/apcs').value).toBe('https://www.facebook.com/apcs')
    expect(cleanValue(champ('url'), 'javascript:alert(1)').error).toBeTruthy()
  })
  it('comprend les différentes façons d’écrire un lien', () => {
    expect(normalizeLink('/adopter')).toBe('/adopter')
    expect(normalizeLink('06 80 24 86 54')).toBe('tel:+33680248654')
    expect(normalizeLink('contact@apcs.fr')).toBe('mailto:contact@apcs.fr')
    expect(normalizeLink('www.exemple.fr')).toBe('https://www.exemple.fr')
    expect(normalizeLink('//pirate.com')).toBe('')
    // Jamais de lien « javascript: » (au pire une adresse web inoffensive).
    expect(normalizeLink('javascript:alert(1)')).toBe('')
    expect(normalizeLink('pas une adresse')).toBe('')
    expect(normalizeLink('/ma page')).toBe('')
  })
})

describe('valeurs par défaut des réglages', () => {
  it('remplit les téléphones de l’association', () => {
    const v = emptyValues(SITE_SETTINGS)
    expect(v.phone1).toBe('06 80 24 86 54')
    expect(v.phone2).toBe('06 87 01 41 35')
    expect(v.donText).toMatch(/RIB/)
    expect(missingFields(SITE_SETTINGS, v)).toEqual({})
  })
  it('signale un champ obligatoire vidé', () => {
    expect(missingFields(SITE_SETTINGS, { ...emptyValues(SITE_SETTINGS), phone1: '' })).toHaveProperty('phone1')
  })
})

describe('blocs de page', () => {
  const blocs = champ('blocks')
  it('nettoie les blocs et retire les types inconnus', () => {
    const { value } = cleanValue(blocs, JSON.stringify([
      { id: 'abcd1234', type: 'titre', text: '  Adopter  ', level: '3' },
      { id: 'zzz', type: 'inconnu', text: 'x' },
      { type: 'image', image: IMG, caption: 'Orton', size: 'nimporte' },
    ]), { blockTypes: getBlockType })
    expect(value).toHaveLength(2)
    expect(value[0]).toEqual({ id: 'abcd1234', type: 'titre', surtitre: '', text: 'Adopter', level: '3' })
    expect(value[1].size).toBe('large') // valeur invalide → première option
    expect(value[1].id).toMatch(/^[a-z0-9]{4,12}$/) // identifiant créé
  })
  it('nettoie le texte riche et les liens des boutons', () => {
    const { value, error } = cleanValue(blocs, [
      { type: 'texte', body: { type: 'doc', content: [{ type: 'script', text: 'alert(1)' }, { type: 'paragraph', content: [{ type: 'text', text: 'Bonjour' }] }] } },
      { type: 'bouton', label: 'Appeler', href: '06 80 24 86 54' },
      { type: 'bouton', label: 'Pirate', href: 'javascript:alert(1)' },
    ], { blockTypes: getBlockType })
    expect(value[0].body.content).toHaveLength(1)
    expect(value[1].href).toBe('tel:+33680248654')
    expect(value[2].href).toBe('') // lien dangereux retiré…
    expect(error).toMatch(/Bloc 3 \(Bouton\) – Lien/) // …et signalé
  })
  it('liste les blocs incomplets avant publication', () => {
    const pb = incompleteBlocks([
      { type: 'titre', text: '' },
      { type: 'bouton', label: 'Ok', href: '/adopter' },
      { type: 'video', url: 'https://vimeo.com/123', caption: 'Ma vidéo' },
    ], getBlockType)
    expect(pb).toHaveLength(2)
    expect(pb[0]).toMatch(/Bloc 1 \(Titre\)/)
    expect(pb[1]).toMatch(/YouTube/)
  })
  it('reconnaît les adresses YouTube', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ?t=3')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeId('https://vimeo.com/123')).toBeNull()
  })
  it('trouve les images utilisées dans les blocs (médiathèque « utilisée par »)', () => {
    const fields = [{ name: 'blocks', type: 'blocks', label: 'Contenu' }, { name: 'seoImage', type: 'image', label: 'Partage' }]
    const used = imagesUsed(fields, {
      blocks: [{ type: 'image', image: IMG }, { type: 'galerie', images: [IMG, IMG2] }],
      seoImage: IMG2,
    }, getBlockType)
    expect([...used.keys()]).toEqual([IMG, IMG2])
    expect(used.get(IMG)).toMatch(/bloc 1 \(Image\)/)
  })
  it('limite le nombre de blocs', () => {
    const { value, error } = cleanValue(blocs, Array.from({ length: 90 }, () => ({ type: 'separateur' })), { blockTypes: getBlockType })
    expect(value).toHaveLength(80)
    expect(error).toMatch(/80 blocs/)
  })
})

describe('menus', () => {
  it('reprend les menus par défaut tant que rien n’est enregistré', () => {
    expect(withMenuDefaults(null)).toEqual(DEFAULT_MENUS)
    expect(withMenuDefaults({ principal: [] }).principal).toEqual([])
  })
  it('nettoie les liens et ignore les lignes vides', () => {
    const { value, errors } = cleanMenus(JSON.stringify({
      principal: [{ label: 'Adopter', url: '/adopter' }, { label: '', url: '' }, { label: 'Facebook', url: 'facebook.com/apcs' }],
      legal: [{ label: 'Sans lien', url: '' }],
    }))
    expect(value.principal).toEqual([{ label: 'Adopter', url: '/adopter' }, { label: 'Facebook', url: 'https://facebook.com/apcs' }])
    expect(errors).toHaveLength(1)
  })
  it('limite le menu du haut à 6 liens', () => {
    const { errors } = cleanMenus({ principal: Array.from({ length: 7 }, (_, i) => ({ label: `L${i}`, url: '/' })), pied: [] })
    expect(errors[0]).toMatch(/6 liens/)
  })
})
