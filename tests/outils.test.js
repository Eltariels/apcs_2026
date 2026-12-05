import { describe, expect, it } from 'vitest'
import { slugify } from '../app/content/slug.js'
import { msToParisLocal, parisLocalToMs } from '../app/lib/dates.js'
import { imageProps } from '../app/lib/format.js'
import { diff } from '../app/lib/diff.js'
import { missingRequired, parseContent } from '../app/lib/content.server.js'
import { CONTENT_TYPES } from '../app/content/types.js'

describe('adresses (slug)', () => {
  it('transforme un titre en adresse propre', () => {
    expect(slugify('Les nouvelles d’Orton !')).toBe('les-nouvelles-d-orton')
    expect(slugify('  Éte À Noël  œuvre ')).toBe('ete-a-noel-oeuvre')
    expect(slugify('')).toBe('')
  })
})

describe('heure de Paris', () => {
  it('convertit en hiver (UTC+1) et en été (UTC+2)', () => {
    expect(new Date(parisLocalToMs('2026-12-12T09:00')).toISOString()).toBe('2026-12-12T08:00:00.000Z')
    expect(new Date(parisLocalToMs('2026-07-14T09:00')).toISOString()).toBe('2026-07-14T07:00:00.000Z')
    expect(msToParisLocal(Date.parse('2026-07-14T07:00:00Z'))).toBe('2026-07-14T09:00')
    expect(parisLocalToMs('n’importe quoi')).toBeNull()
  })
})

describe('images responsives', () => {
  it('propose les trois tailles avec leurs vraies largeurs', () => {
    const p = imageProps({ keyLarge: 'a/l.webp', keyMedium: 'a/m.webp', keyThumb: 'a/t.webp', width: 2000, height: 1000, focalX: 30, focalY: 20 })
    expect(p.srcSet).toBe('/media/a/t.webp 480w, /media/a/m.webp 1000w, /media/a/l.webp 2000w')
    expect(p.style.objectPosition).toBe('30% 20%')
  })
  it('évite les doublons pour une petite image', () => {
    const p = imageProps({ keyLarge: 'l', keyMedium: 'm', keyThumb: 't', width: 400, height: 300 })
    expect(p.srcSet).toBe('/media/t 400w')
  })
})

describe('journal : différences avant / après', () => {
  it('ne garde que ce qui a changé', () => {
    expect(diff({ a: 1, b: [1] }, { a: 2, b: [1] }, ['a', 'b'])).toEqual({ a: { avant: 1, apres: 2 } })
  })
})

describe('saisie d’une actualité', () => {
  const type = CONTENT_TYPES.article
  it('nettoie les champs et refuse les valeurs invalides', () => {
    const f = new FormData()
    f.set('title', '  Mon titre  ')
    f.set('slug', 'Mon Titre !!')
    f.set('category', 'pas-une-categorie')
    f.set('cover', 'pas-un-id')
    f.set('body', JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Bonjour' }] }] }))
    const { content, errors } = parseContent(type, f)
    expect(errors).toEqual({})
    expect(content.title).toBe('Mon titre')
    expect(content.slug).toBe('mon-titre')
    expect(content.category).toBe(type.fields.find((x) => x.name === 'category').options[0].value)
    expect(content.cover).toBeNull()
  })
  it('signale les champs obligatoires manquants pour publier', () => {
    const vide = parseContent(type, new FormData()).content
    expect(Object.keys(missingRequired(type, vide))).toEqual(['title', 'body'])
  })
  it('signale un titre trop long', () => {
    const f = new FormData()
    f.set('title', 'x'.repeat(200))
    expect(parseContent(type, f).errors.title).toBeTruthy()
  })
})
