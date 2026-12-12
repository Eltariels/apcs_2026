// Blocs des pages (comme les blocs de l'éditeur de WordPress).
// Une page est une suite de blocs : titre, texte, image, bouton, questions…
// Partagé serveur / interface. L'affichage est dans components/site/Blocks.jsx.
// Les extensions peuvent ajouter leurs propres blocs (voir app/plugins).

import { ARTICLE_CATEGORIES } from './categories.js'
import { pluginBlocks } from '../plugins/registry.js'

/**
 * @typedef {{ id: string, label: string, description: string, icone: string,
 *   fields: import('./fields.js').FieldDef[], plugin?: string, section?: boolean,
 *   check?: (bloc: Record<string, any>) => string | null }} BlockType
 * check : vérification supplémentaire avant publication (renvoie un message si problème).
 * section : bloc « pleine largeur » (une bande de la maquette), les autres se suivent dans une colonne de texte.
 */

const ALIGN = [{ value: 'gauche', label: 'Image à gauche' }, { value: 'droite', label: 'Image à droite' }]

/** Texte riche d'un seul paragraphe (valeur par défaut). @param {string} texte */
function paragraphe(texte) {
  return { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texte }] }] }
}

/** Couleur de fond des grandes sections (maquette « Horizon bleu »). */
const FOND = (defaut) => ({
  name: 'fond', type: 'select', label: 'Couleur de fond', default: defaut, options: [
    { value: 'blanc', label: 'Blanc' }, { value: 'ciel', label: 'Bleu ciel' }, { value: 'pale', label: 'Bleu très pâle' },
    { value: 'marine', label: 'Bleu marine (texte blanc)' }, { value: 'bleu', label: 'Bleu vif (texte blanc)' }],
})
const SURTITRE = (defaut = '') => ({ name: 'surtitre', type: 'text', label: 'Petit texte au-dessus du titre', max: 60, default: defaut,
  hint: 'Écrit en capitales bleues. Ex. : L’ASSOCIATION. Facultatif.' })
const TITRE_LONG = (defaut = '') => ({ name: 'title', type: 'textarea', label: 'Titre', max: 120, default: defaut,
  hint: 'Pour couper le titre en deux lignes, passez à la ligne.' })
const LIEN = (prefixe, texte, href, label = 'Lien') => [
  { name: `${prefixe}Label`, type: 'text', label: `${label} – texte`, max: 60, default: texte },
  { name: `${prefixe}Href`, type: 'link', label: `${label} – destination`, default: href, placeholder: '/adopter, 06 80 24 86 54, https://…' },
]
/** Icônes proposées (dessins de la maquette). */
export const BLOCK_ICONS = [
  { value: 'coeur', label: 'Cœur' }, { value: 'maison', label: 'Maison' }, { value: 'personnes', label: 'Personnes' },
  { value: 'patte', label: 'Patte' }, { value: 'coche', label: 'Coche' }, { value: 'telephone', label: 'Téléphone' },
  { value: 'mail', label: 'Lettre' }, { value: 'calendrier', label: 'Calendrier' }, { value: 'lieu', label: 'Lieu' },
]
/** Une carte du bloc « Façons d'aider ». */
const CARTE = (n, titre, texte, lien, href, icone) => [
  { name: `c${n}Icon`, type: 'select', label: `Carte ${n} – dessin`, options: BLOCK_ICONS, default: icone },
  { name: `c${n}Title`, type: 'text', label: `Carte ${n} – titre`, max: 60, default: titre },
  { name: `c${n}Text`, type: 'textarea', label: `Carte ${n} – texte`, max: 220, default: texte },
  ...LIEN(`c${n}`, lien, href, `Carte ${n} – lien`),
]

/** @type {BlockType[]} */
export const CORE_BLOCKS = [
  { id: 'hero', label: 'Grande bannière', icone: '★', section: true,
    description: 'Le grand titre en haut de la page d’accueil, avec une photo et deux boutons.',
    fields: [
      SURTITRE('Un nouveau départ, ensemble'),
      { name: 'title', type: 'text', label: 'Titre', required: true, max: 80, default: 'Une seconde chance.' },
      { name: 'titleItalic', type: 'text', label: 'Suite du titre (en italique bleu)', max: 80, default: 'Toute une vie.' },
      { name: 'text', type: 'textarea', label: 'Texte', max: 300, default: 'Nous protégeons les Colleys et les Shetland. Et si leur nouvelle histoire commençait avec vous ?' },
      ...LIEN('b1', 'Rencontrer nos protégés', '/adopter', 'Bouton 1'),
      ...LIEN('b2', 'Nous soutenir', '/faire-un-don', 'Bouton 2'),
      { name: 'note', type: 'text', label: 'Petite phrase sous les boutons', max: 100, default: 'Des rencontres qui changent deux vies.' },
      { name: 'image', type: 'image', label: 'Photo', hint: 'Laissez vide pour garder la photo du shetland.' },
      { name: 'cardTitle', type: 'text', label: 'Étiquette sur la photo – phrase', max: 60, default: 'Ensemble, pour eux.' },
      { name: 'cardText', type: 'text', label: 'Étiquette sur la photo – petit texte', max: 60, default: 'Une famille. Un lien. Une vie.' },
    ] },
  { id: 'engagements', label: 'Bandeau d’engagements', icone: '✓', section: true,
    description: 'Une bande bleu marine avec 3 ou 4 engagements courts et leurs dessins.',
    fields: [
      { name: 'items', type: 'textarea', label: 'Engagements (un par ligne)', required: true, max: 300,
        default: 'Colleys & Shetland\nProtection & sauvetage\nFamilles d’accueil\nAdoption accompagnée',
        hint: 'Les dessins suivent cet ordre : patte, cœur, maison, coche, personnes.' },
    ] },
  { id: 'presentation', label: 'Présentation avec photo', icone: '◧', section: true,
    description: 'Une photo avec une étiquette, et à côté un titre, un texte et un lien (ex. : « L’association »).',
    fields: [
      { name: 'image', type: 'image', label: 'Photo', hint: 'Laissez vide pour garder la photo de la bénévole et du colley.' },
      { name: 'badge', type: 'text', label: 'Étiquette sur la photo', max: 60, default: 'Protéger. Accueillir. Aimer.' },
      { name: 'align', type: 'select', label: 'Position de la photo', options: ALIGN },
      SURTITRE('L’association'),
      { ...TITRE_LONG('À leurs côtés.\nÀ chaque étape.'), required: true },
      { name: 'body', type: 'richtext', label: 'Texte', required: true,
        default: paragraphe('L’APCS se mobilise pour la protection des Colleys et des Shetland. Du sauvetage à l’adoption, nous les accompagnons vers une vie meilleure, avec vous.') },
      ...LIEN('link', 'Découvrir notre association', '', 'Lien (laissez la destination vide pour le cacher)'),
      FOND('blanc'),
    ] },
  { id: 'actions', label: 'Façons d’aider (3 cartes)', icone: '③', section: true,
    description: 'Trois cartes numérotées : faire un don, famille d’accueil, adhérer…',
    fields: [
      SURTITRE('Agir ensemble'),
      TITRE_LONG('Pas besoin d’adopter pour aider.'),
      ...CARTE(1, 'Faire un don', 'Chaque contribution aide à prendre soin de nos protégés. Appelez-nous : nous vous transmettrons notre RIB.', 'Demander notre RIB', '/faire-un-don', 'coeur'),
      ...CARTE(2, 'Ouvrir son foyer', 'Devenez famille d’accueil, le temps d’un nouveau départ.', 'Devenir famille d’accueil', '/contact', 'maison'),
      ...CARTE(3, 'Rejoindre l’aventure', 'Adhérez à l’APCS et faites grandir notre chaîne de solidarité.', 'Adhérer à l’association', '/contact', 'personnes'),
      FOND('blanc'),
    ] },
  { id: 'appel', label: 'Appel à l’action', icone: '♥', section: true,
    description: 'Une bande bleue avec un message fort et un gros bouton blanc.',
    fields: [
      SURTITRE('Ensemble, pour eux'),
      { ...TITRE_LONG('Leur prochain chapitre s’écrit avec vous.'), required: true },
      { name: 'text', type: 'textarea', label: 'Texte', max: 250, default: 'Un foyer, un don, un partage. Chaque geste compte.' },
      ...LIEN('button', 'Je les soutiens', '/faire-un-don', 'Bouton'),
      { name: 'fond', type: 'select', label: 'Couleur de fond', default: 'bleu',
        options: [{ value: 'bleu', label: 'Bleu vif' }, { value: 'marine', label: 'Bleu marine' }] },
    ] },
  { id: 'titre', label: 'Titre', icone: 'T', description: 'Un titre pour découper la page en parties.',
    fields: [
      { name: 'surtitre', type: 'text', label: 'Petit texte au-dessus (facultatif)', max: 60, hint: 'Écrit en capitales bleues.' },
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
  { id: 'coordonnees', label: 'Nous contacter', icone: '☎', section: true,
    description: 'Les téléphones, l’email et les horaires (repris des Réglages), en cartes.',
    fields: [
      SURTITRE('Restons en contact'),
      { name: 'title', type: 'text', label: 'Titre', max: 120, default: 'Une question ? Appelez-nous.' },
      { name: 'text', type: 'textarea', label: 'Texte d’introduction', max: 400 },
      { name: 'withDon', type: 'boolean', label: 'Ajouter la carte « Faire un don par virement »', default: true },
      FOND('blanc'),
    ] },
  { id: 'chiens', label: 'Liste de chiens', icone: '🐕', section: true,
    description: 'Les chiens à l’adoption (ou adoptés), mis à jour tout seuls.',
    fields: [
      SURTITRE('Ils ont besoin de vous'),
      { name: 'title', type: 'text', label: 'Titre', max: 120, default: 'Une rencontre peut tout changer.' },
      { name: 'which', type: 'select', label: 'Quels chiens ?', options: [
        { value: 'adopter', label: 'À l’adoption (S.O.S en premier)' }, { value: 'sos', label: 'S.O.S uniquement' },
        { value: 'retraite', label: 'Panier retraite' }, { value: 'adoptes', label: 'Adoptés récemment' }] },
      { name: 'layout', type: 'select', label: 'Présentation', options: [
        { value: 'vedette', label: 'Le premier chien en grand, avec une carte de conseil' },
        { value: 'grille', label: 'Tous les chiens en cartes' }] },
      { name: 'count', type: 'select', label: 'Combien ?', default: '1', options: ['1', '3', '4', '6', '9', '12'].map((n) => ({ value: n, label: n === '1' ? '1 chien' : `${n} chiens` })) },
      { name: 'adviceTitle', type: 'text', label: 'Carte de conseil – titre', max: 80, default: 'Une adoption, ça se prépare.',
        hint: 'Seulement avec « le premier chien en grand ». Laissez vide pour ne pas afficher la carte.' },
      { name: 'adviceText', type: 'textarea', label: 'Carte de conseil – texte', max: 250,
        default: 'Du temps, un cadre adapté, de l’attention : adoptons les bons réflexes avant de nous engager.' },
      ...LIEN('advice', 'Les questions à se poser', '/contact', 'Carte de conseil – bouton'),
      { name: 'note', type: 'text', label: 'Phrase sous les chiens', max: 160, default: 'Chaque chien a son histoire. Prenons le temps de trouver la bonne famille.' },
      FOND('ciel'),
    ] },
  { id: 'actualites', label: 'Dernières actualités', icone: '✎', section: true,
    description: 'Les dernières actualités publiées (le journal), mises à jour toutes seules.',
    fields: [
      SURTITRE('Le journal de l’APCS'),
      { name: 'title', type: 'text', label: 'Titre', max: 120, default: 'Des nouvelles, et de belles histoires.' },
      { name: 'category', type: 'select', label: 'Catégorie', options: [{ value: '', label: 'Toutes les catégories' }, ...ARTICLE_CATEGORIES] },
      { name: 'count', type: 'select', label: 'Combien ?', options: ['3', '6'].map((n) => ({ value: n, label: `${n} actualités` })) },
      FOND('pale'),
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
