// Page d'accueil du modèle « Horizon bleu » : affichée tant qu'aucune page d'accueil n'est choisie,
// et proposée comme point de départ dans « Pages » (« Créer la page d'accueil du modèle »).
// Partagé serveur / interface.

import { getBlockType } from './blocks.js'
import { emptyValues } from './fields.js'

/** Un bloc rempli avec ses valeurs par défaut. @param {string} type @param {string} id @param {Record<string, any>} [valeurs] */
function bloc(type, id, valeurs = {}) {
  const def = getBlockType(type)
  if (!def) throw new Error(`Bloc inconnu : ${type}`)
  return { id, type, ...emptyValues(def.fields), ...valeurs }
}

/** Les blocs de la page d'accueil de la maquette, dans l'ordre. */
export function homeBlocks() {
  return [
    bloc('hero', 'hzhero'),
    bloc('engagements', 'hzengage'),
    bloc('presentation', 'hzasso'),
    bloc('chiens', 'hzchiens'),
    bloc('actions', 'hzactions'),
    bloc('actualites', 'hzjournal'),
    bloc('appel', 'hzappel'),
    bloc('coordonnees', 'hzcontact'),
  ]
}

/** Contenu complet de la page d'accueil du modèle. */
export function homePage() {
  return {
    title: 'Accueil',
    intro: '',
    hideTitle: true,
    blocks: homeBlocks(),
  }
}
