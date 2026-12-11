import { describe, expect, it } from 'vitest'
import { normalizePath } from '../app/lib/redirects.server.js'

describe('adresses des redirections', () => {
  it('met les adresses sous une forme unique', () => {
    expect(normalizePath('/adopter/')).toBe('/adopter')
    expect(normalizePath('adopter')).toBe('/adopter')
    expect(normalizePath('//adopter')).toBe('/adopter')
    expect(normalizePath('/')).toBe('/')
    expect(normalizePath('  /Nos%20chiens  ')).toBe('/Nos%20chiens')
    expect(normalizePath('/page#ancre')).toBe('/page')
  })
  it('garde les paramètres (anciennes adresses du blog Dotclear)', () => {
    expect(normalizePath('/apcs/index.php?post/2023/01/15/Orton')).toBe('/apcs/index.php?post/2023/01/15/Orton')
  })
  it('accepte une adresse complète de l’ancien site', () => {
    expect(normalizePath('https://sheepdog.eu/apcs/index.php?pages/Adoption')).toBe('/apcs/index.php?pages/Adoption')
    expect(normalizePath('https://exemple.fr/chiens/orton/')).toBe('/chiens/orton')
  })
  it('refuse le vide', () => {
    expect(normalizePath('')).toBe('')
    expect(normalizePath('   ')).toBe('')
  })
})
