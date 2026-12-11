// Cycle de vie d'un contenu (fonctions pures, testées dans tests/workflow.test.js).
//
//   brouillon ──(envoyer en relecture)──► en relecture
//      │  ▲                                   │
//      │  └──────────(dépublier)──────────┐   │
//      ├──(programmer)──► programmé ──(date atteinte)──► publié ──(archiver)──► archivé
//      └──(publier)─────────────────────────────────────►   ▲  ◄──(désarchiver)──┘
//
// On travaille toujours sur `draft` (copie de travail) ; publier recopie `draft` dans `data`.
//
// « nouveau » : contenu qui vient d'être ouvert avec « + Nouveau… » et jamais enregistré.
// Il n'apparaît nulle part ; le premier enregistrement en fait un vrai brouillon.
// S'il est abandonné (bouton Retour), il est supprimé automatiquement au bout de 24 h.

/**
 * @typedef {{ status: string, data: any, draft: any, publishAt: number|null, publishedAt: number|null, archivedAt: number|null }} EntryState
 * @typedef {'save'|'autosave'|'submit'|'publish'|'schedule'|'unpublish'|'archive'|'unarchive'|'discard'} Intent
 */

/** Statut d'un contenu créé mais jamais enregistré (invisible dans les listes). */
export const NOUVEAU = 'nouveau'

/** Intentions qui demandent la permission « Publier ». */
export const PUBLISH_INTENTS = new Set(['publish', 'schedule', 'unpublish', 'archive', 'unarchive'])

/** Intentions qui modifient ce qui est visible sur le site (→ vider le cache). */
export const LIVE_INTENTS = new Set(['publish', 'schedule', 'unpublish', 'archive', 'unarchive'])

/**
 * Calcule le nouvel état d'un contenu.
 * @param {EntryState} entry
 * @param {Intent} intent
 * @param {{ content?: any, now: number, publishAt?: number | null, canPublish: boolean }} opts
 * @returns {{ error: string } | { patch: Partial<EntryState> }}
 */
export function transition(entry, intent, { content, now, publishAt = null, canPublish }) {
  if (PUBLISH_INTENTS.has(intent) && !canPublish) {
    return { error: 'Vous n’avez pas la permission de publier. Envoyez plutôt le contenu en relecture.' }
  }
  const working = content ?? entry.draft ?? entry.data

  switch (intent) {
    case 'save':
    case 'autosave':
      return { patch: entry.status === NOUVEAU ? { draft: working, status: 'draft' } : { draft: working } }

    case 'submit':
      if (![NOUVEAU, 'draft', 'pending'].includes(entry.status)) return { error: 'Seul un brouillon peut être envoyé en relecture.' }
      return { patch: { draft: working, status: 'pending' } }

    case 'publish':
      return { patch: {
        status: 'published', data: working, draft: null, publishAt: null, archivedAt: null,
        publishedAt: entry.publishedAt ?? now,
      } }

    case 'schedule':
      if (!publishAt || publishAt <= now) return { error: 'Choisissez une date et une heure dans le futur.' }
      if (entry.status === 'published' || entry.status === 'archived') {
        return { error: 'Ce contenu est déjà en ligne : utilisez « Mettre à jour ».' }
      }
      return { patch: { status: 'scheduled', data: working, draft: null, publishAt, publishedAt: publishAt, archivedAt: null } }

    case 'unpublish':
      if (!['published', 'scheduled', 'archived'].includes(entry.status)) return { error: 'Ce contenu n’est pas en ligne.' }
      return { patch: { status: 'draft', draft: entry.draft ?? entry.data, data: null, publishAt: null, archivedAt: null } }

    case 'archive':
      if (entry.status !== 'published') return { error: 'Seul un contenu publié peut être archivé.' }
      return { patch: { status: 'archived', archivedAt: now } }

    case 'unarchive':
      if (entry.status !== 'archived') return { error: 'Ce contenu n’est pas archivé.' }
      return { patch: { status: 'published', archivedAt: null } }

    case 'discard':
      if (!entry.data) return { error: 'Rien à annuler : ce contenu n’a jamais été publié.' }
      return { patch: { draft: null } }

    default:
      return { error: 'Action inconnue.' }
  }
}

/**
 * Le contenu est-il visible sur le site ? (publié, archivé, ou programmé et date atteinte)
 * @param {{ status: string, publishAt: number|null, deletedAt?: number|null }} entry @param {number} now
 */
export function isLive(entry, now) {
  if (entry.deletedAt) return false
  if (entry.status === 'published' || entry.status === 'archived') return true
  return entry.status === 'scheduled' && !!entry.publishAt && entry.publishAt <= now
}
