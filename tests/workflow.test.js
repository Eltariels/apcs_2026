import { describe, expect, it } from 'vitest'
import { NOUVEAU, isLive, transition } from '../app/content/workflow.js'

const NOW = 1_800_000_000_000
const brouillon = { status: 'draft', data: null, draft: { title: 'A' }, publishAt: null, publishedAt: null, archivedAt: null }
const publie = { status: 'published', data: { title: 'En ligne' }, draft: null, publishAt: null, publishedAt: NOW - 1000, archivedAt: null }

describe('cycle de vie des contenus', () => {
  it('enregistre un brouillon sans toucher à la version en ligne', () => {
    const r = transition(publie, 'save', { content: { title: 'Modifié' }, now: NOW, canPublish: true })
    expect(r.patch).toEqual({ draft: { title: 'Modifié' } })
  })

  it('publie : recopie le brouillon en ligne et garde la date de 1re publication', () => {
    const r = transition({ ...publie, draft: { title: 'V2' } }, 'publish', { now: NOW, canPublish: true })
    expect(r.patch.data).toEqual({ title: 'V2' })
    expect(r.patch.draft).toBeNull()
    expect(r.patch.publishedAt).toBe(NOW - 1000)
    expect(r.patch.status).toBe('published')
  })

  it('refuse de publier sans la permission', () => {
    expect(transition(brouillon, 'publish', { now: NOW, canPublish: false })).toHaveProperty('error')
    expect(transition(publie, 'archive', { now: NOW, canPublish: false })).toHaveProperty('error')
  })

  it('un contributeur peut envoyer en relecture', () => {
    const r = transition(brouillon, 'submit', { now: NOW, canPublish: false })
    expect(r.patch.status).toBe('pending')
  })

  it('programme uniquement dans le futur', () => {
    expect(transition(brouillon, 'schedule', { now: NOW, publishAt: NOW - 1, canPublish: true })).toHaveProperty('error')
    const r = transition(brouillon, 'schedule', { now: NOW, publishAt: NOW + 3600_000, canPublish: true })
    expect(r.patch).toMatchObject({ status: 'scheduled', publishAt: NOW + 3600_000, data: { title: 'A' } })
  })

  it('archive puis désarchive', () => {
    const a = transition(publie, 'archive', { now: NOW, canPublish: true })
    expect(a.patch).toEqual({ status: 'archived', archivedAt: NOW })
    const d = transition({ ...publie, status: 'archived' }, 'unarchive', { now: NOW, canPublish: true })
    expect(d.patch).toEqual({ status: 'published', archivedAt: null })
    expect(transition(brouillon, 'archive', { now: NOW, canPublish: true })).toHaveProperty('error')
  })

  it('dépublier remet le contenu en brouillon sans le perdre', () => {
    const r = transition(publie, 'unpublish', { now: NOW, canPublish: true })
    expect(r.patch).toMatchObject({ status: 'draft', data: null, draft: { title: 'En ligne' } })
  })

  it('abandonner les modifications ne marche que si une version est en ligne', () => {
    expect(transition(brouillon, 'discard', { now: NOW, canPublish: true })).toHaveProperty('error')
    expect(transition({ ...publie, draft: { title: 'x' } }, 'discard', { now: NOW, canPublish: true }).patch).toEqual({ draft: null })
  })

  it('isLive : publié, archivé, ou programmé dont la date est passée', () => {
    expect(isLive(publie, NOW)).toBe(true)
    expect(isLive({ ...publie, status: 'archived' }, NOW)).toBe(true)
    expect(isLive({ status: 'scheduled', publishAt: NOW + 1 }, NOW)).toBe(false)
    expect(isLive({ status: 'scheduled', publishAt: NOW - 1 }, NOW)).toBe(true)
    expect(isLive({ ...publie, deletedAt: NOW }, NOW)).toBe(false)
    expect(isLive(brouillon, NOW)).toBe(false)
  })
})

describe('nouveau contenu jamais enregistré', () => {
  const nouveau = { status: NOUVEAU, data: null, draft: { title: '' }, publishAt: null, publishedAt: null, archivedAt: null }
  it('devient un brouillon au premier enregistrement (même automatique)', () => {
    for (const intent of ['save', 'autosave']) {
      expect(transition(nouveau, intent, { content: { title: 'Orton' }, now: 1, canPublish: true })).toEqual({ patch: { draft: { title: 'Orton' }, status: 'draft' } })
    }
  })
  it('peut être publié ou envoyé en relecture directement', () => {
    expect(transition(nouveau, 'publish', { content: { title: 'Orton' }, now: 5, canPublish: true }).patch.status).toBe('published')
    expect(transition(nouveau, 'submit', { content: { title: 'Orton' }, now: 5, canPublish: false }).patch.status).toBe('pending')
  })
  it('un brouillon existant garde son statut', () => {
    expect(transition({ ...nouveau, status: 'pending' }, 'save', { content: {}, now: 1, canPublish: true }).patch.status).toBeUndefined()
  })
})
