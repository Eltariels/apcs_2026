// Blocs des pages (comme les blocs de l'éditeur de WordPress).
// Une page est une suite de blocs : titre, texte, image, bouton, questions…
// Partagé serveur / interface. L'affichage est dans components/site/Blocks.jsx.
// Les extensions peuvent ajouter leurs propres blocs (voir app/plugins).

import { ARTICLE_CATEGORIES } from './categories.js'
import { pluginBlocks } from '../plugins/registry.js'

/**
 * @typedef {{ id: string, label: string, description: string, icone: string,
 *   fields: import('./fields.js').FieldDef[], plugin?: string,
 *   check?: (bloc: Record<string, any>) => string | null }} BlockType
 * check : vérification supplémentaire avant publication (renvoie un message si problème).
 */

const ALIGN = [{ value: 'gauche', label: 'Image à gauche' }, { value: 'droite', label: 'Image à droite' }]

/** @type {BlockType[]} */
export const CORE_BLOCKS = [
  { id: 'titre', label: 'Titre', icone: 'T', description: 'Un titre pour découper la page en parties.',
    fields: [
      { name: 'text', type: 'text', label: 'Titre', required: true, max: 150 },
      { name: 'level', type: 'select', label: 'Taille', options: [{ value: '2', label: 'Titre' }, { value: '3', label: 'Sous-titre' }] },
    ] },
  { id: 'texte', label: 'Texte', icone: '¶', description: 'Des paragraphes, avec gras, listes et liens.',
    fields: [{ name: 'body', type: 'richtext', label: 'Texte', required: true }] },
  { id: 'image', label: 'Image', icone: '▣', description: 'Une photo, avec une légende si besoin.',
    fields: [
      { name: 'image', type: 'image', label: 'Image', required: true },
      { name: 'caption', type: 'text', label: 'Légende', max: 200 },
      { name: 'size', type: 'select', label: 'Largeur', options: [{ value: 'large', label: 'Toute la largeur' }, { value: 'moyenne', label: 'Moyenne' }] },
    ] },
  { id: 'imageTexte', label: 'Image et texte', icone: '▤', description: 'Une photo à côté d’un texte.',
    fields: [
      { name: 'image', type: 'image', label: 'Image', required: true },
      { name: 'body', type: 'richtext', label: 'Texte', required: true },
      { name: 'align', type: 'select', label: 'Position de l’image', options: ALIGN },
    ] },
  { id: 'bouton', label: 'Bouton', icone: '➜', description: 'Un gros bouton vers une page, un téléphone ou un site.',
    fields: [
      { name: 'label', type: 'text', label: 'Texte du bouton', required: true, max: 60, placeholder: 'Ex. : Voir les chiens à adopter' },
      { name: 'href', type: 'link', label: 'Lien', required: true, placeholder: '/adopter, 06 80 24 86 54, https://…',
        hint: 'Une page du site (ex. /adopter), un numéro de téléphone, un email ou une adresse web.' },
      { name: 'style', type: 'select', label: 'Apparence', options: [{ value: 'principal', label: 'Bouton plein (le plus visible)' }, { value: 'secondaire', label: 'Bouton contour' }] },
    ] },
  { id: 'encadre', label: 'Encadré', icone: '!', description: 'Un message mis en valeur : information, important, urgent.',
    fields: [
      { name: 'tone', type: 'select', label: 'Couleur', options: [
        { value: 'info', label: 'Information (bleu)' }, { value: 'important', label: 'Important (jaune)' }, { value: 'urgent', label: 'Urgent (rouge)' }, { value: 'succes', label: 'Bonne nouvelle (vert)' }] },
      { name: 'title', type: 'text', label: 'Titre de l’encadré', max: 120 },
      { name: 'body', type: 'richtext', label: 'Texte', required: true },
    ] },
  { id: 'question', label: 'Question / réponse', icone: '?', description: 'Une question fréquente : la réponse s’ouvre d’un clic. Mettez-en plusieurs à la suite.',
    fields: [
      { name: 'question', type: 'text', label: 'Question', required: true, max: 200 },
      { name: 'answer', type: 'richtext', label: 'Réponse', required: true },
    ] },
  { id: 'galerie', label: 'Galerie de photos', icone: '▦', description: 'Plusieurs photos en mosaïque.',
    fields: [{ name: 'images', type: 'gallery', label: 'Photos', required: true }] },
  { id: 'video', label: 'Vidéo YouTube', icone: '▶', description: 'Une vidéo YouTube (sans publicité ciblée).',
    fields: [
      { name: 'url', type: 'url', label: 'Adresse de la vidéo YouTube', required: true, placeholder: 'https://www.youtube.com/watch?v=…' },
      { name: 'caption', type: 'text', label: 'Titre de la vidéo', required: true, max: 150, hint: 'Lu par les personnes malvoyantes.' },
    ],
    check: (b) => (youtubeId(b.url) ? null : 'cette adresse n’est pas une vidéo YouTube') },
  { id: 'coordonnees', label: 'Nous contacter', icone: '☎', description: 'Les téléphones, l’email et les horaires (repris des Réglages).',
    fields: [
      { name: 'title', type: 'text', label: 'Titre', max: 120, default: 'Une question ? Appelez-nous' },
      { name: 'text', type: 'textarea', label: 'Texte d’introduction', max: 400 },
      { name: 'withDon', type: 'boolean', label: 'Afficher aussi le texte « Faire un don »' },
    ] },
  { id: 'chiens', label: 'Liste de chiens', icone: '🐕', description: 'Les chiens à l’adoption (ou adoptés), mis à jour tout seuls.',
    fields: [
      { name: 'title', type: 'text', label: 'Titre', max: 120, default: 'Ils attendent une famille' },
      { name: 'which', type: 'select', label: 'Quels chiens ?', options: [
        { value: 'adopter', label: 'À l’adoption (S.O.S en premier)' }, { value: 'sos', label: 'S.O.S uniquement' },
        { value: 'retraite', label: 'Panier retraite' }, { value: 'adoptes', label: 'Adoptés récemment' }] },
      { name: 'count', type: 'select', label: 'Combien ?', options: ['3', '6', '9', '12'].map((n) => ({ value: n, label: `${n} chiens` })) },
    ] },
  { id: 'actualites', label: 'Dernières actualités', icone: '✎', description: 'Les dernières actualités publiées, mises à jour toutes seules.',
    fields: [
      { name: 'title', type: 'text', label: 'Titre', max: 120, default: 'Nos dernières nouvelles' },
      { name: 'category', type: 'select', label: 'Catégorie', options: [{ value: '', label: 'Toutes les catégories' }, ...ARTICLE_CATEGORIES] },
      { name: 'count', type: 'select', label: 'Combien ?', options: ['3', '6'].map((n) => ({ value: n, label: `${n} actualités` })) },
    ] },
  { id: 'separateur', label: 'Séparation', icone: '—', description: 'Un trait pour séparer deux parties.', fields: [] },
]

/** Tous les blocs : ceux du CMS puis ceux des extensions. */
export function allBlockTypes() {
  return [...CORE_BLOCKS, ...pluginBlocks()]
}

/** @param {string} id @returns {BlockType | undefined} */
export function getBlockType(id) {
  return CORE_BLOCKS.find((b) => b.id === id) ?? pluginBlocks().find((b) => b.id === id)
}

/** Identifiant d'une vidéo YouTube d'après son adresse. @param {string} url */
export function youtubeId(url) {
  const m = String(url ?? '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/)
  return m ? m[1] : null
}
