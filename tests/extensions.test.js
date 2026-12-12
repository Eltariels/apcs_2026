import { describe, expect, it } from 'vitest'
import { PLUGINS, getPlugin, pluginBlocks } from '../app/plugins/registry.js'
import { PLUGINS_SERVER } from '../app/plugins/registry.server.js'
import { pluginsState, activeIds } from '../app/lib/plugins.server.js'
import { bandeauVisible } from '../app/plugins/bandeau/index.jsx'
import { CORE_BLOCKS, getBlockType, allBlockTypes } from '../app/content/blocks.js'
import { cleanValue, emptyValues, incompleteBlocks } from '../app/content/fields.js'

describe('registre des extensions', () => {
  it('déclare des extensions bien formées', () => {
    expect(PLUGINS.map((p) => p.id)).toEqual(['bandeau', 'compteur'])
    for (const p of PLUGINS) {
      expect(p.nom && p.description && p.version).toBeTruthy()
      for (const b of p.blocks ?? []) expect(b.id.startsWith(`${p.id}-`)).toBe(true)
    }
    // Les parties serveur correspondent à des extensions déclarées.
    for (const id of Object.keys(PLUGINS_SERVER)) expect(getPlugin(id)).toBeTruthy()
  })
  it('ajoute ses blocs à la liste des blocs de page', () => {
    expect(pluginBlocks().map((b) => b.id)).toContain('compteur-chiffres')
    expect(getBlockType('compteur-chiffres')?.plugin).toBe('compteur')
    expect(allBlockTypes().length).toBe(CORE_BLOCKS.length + 1)
  })
  it('valide les blocs des extensions comme les autres', () => {
    const def = getBlockType('compteur-chiffres')
    const bloc = { id: 'abcd1234', type: 'compteur-chiffres', ...emptyValues(def.fields) }
    expect(bloc.adoptes).toBe(true) // valeur par défaut
    const { value } = cleanValue({ name: 'blocks', type: 'blocks', label: 'Contenu' }, [bloc], { blockTypes: getBlockType })
    expect(value[0]).toMatchObject({ type: 'compteur-chiffres', title: 'L’APCS en chiffres', adoptes: true })
    expect(incompleteBlocks(value, getBlockType)).toEqual([])
  })
})

describe('état des extensions', () => {
  it('est inactif par défaut, avec les réglages par défaut', () => {
    const s = pluginsState(null)
    expect(activeIds(s)).toEqual([])
    expect(s.config.bandeau).toMatchObject({ message: '', tone: 'info' })
  })
  it('ignore les extensions qui ne sont plus installées', () => {
    const s = pluginsState({ enabled: { bandeau: true, disparue: true }, config: { bandeau: { message: 'Bonjour' } } })
    expect(activeIds(s)).toEqual(['bandeau'])
    expect(s.config.bandeau.message).toBe('Bonjour')
    expect(s.config.disparue).toBeUndefined()
  })
})

describe('bandeau d’annonce', () => {
  it('s’affiche jusqu’à la date choisie incluse', () => {
    const c = { message: 'Portes ouvertes', until: '2026-12-14' }
    expect(bandeauVisible(c, '2026-12-14')).toBe(true)
    expect(bandeauVisible(c, '2026-12-15')).toBe(false)
    expect(bandeauVisible({ message: 'Sans fin' }, '2030-01-01')).toBe(true)
    expect(bandeauVisible({ message: '' }, '2026-01-01')).toBe(false)
  })
})
