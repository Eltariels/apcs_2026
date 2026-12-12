// Types de contenus du CMS (comme les « types de publication » de WordPress).
// Partagé serveur / interface. Pour ajouter un type (pages…), on le déclare ici.

import { COMPATIBILITE, DOG_BREEDS, DOG_SEX, DOG_STATUS, dogBeforeSave } from './dogs.js'
import { ARTICLE_CATEGORIES } from './categories.js'

/**
 * @typedef {import('./fields.js').FieldDef} FieldDef
 * @typedef {{ id: string, label: string, singulier: string, nouveau: string, feminin?: boolean,
 *   admin: string, public: string, fields: FieldDef[],
 *   listField?: string, thumbField?: string, quickFields?: string[], summaryField?: string, reservedSlugs?: string[],
 *   beforeSave?: (content: Record<string, any>, now?: number) => Record<string, any> }} ContentType
 *
 * - listField    : champ « liste déroulante » affiché et filtrable dans la liste de l'admin
 * - thumbField   : image affichée en vignette dans la liste
 * - quickFields  : champs modifiables en un clic depuis la liste (sans ouvrir la fiche)
 * - summaryField : champ texte utilisé comme résumé (cartes, Google)
 * - beforeSave   : règle automatique appliquée avant chaque enregistrement
 * - reservedSlugs : adresses interdites (déjà prises par une rubrique du site)
 */

export { ARTICLE_CATEGORIES }

/** @type {Record<string, ContentType>} */
export const CONTENT_TYPES = {
  article: {
    id: 'article',
    label: 'Actualités',
    singulier: 'actualité',
    nouveau: 'Nouvelle actualité',
    feminin: true,
    admin: '/admin/actualites',
    public: '/actualites',
    listField: 'category',
    thumbField: 'cover',
    summaryField: 'excerpt',
    fields: [
      { name: 'title', type: 'text', label: 'Titre', required: true, max: 150 },
      { name: 'category', type: 'select', label: 'Catégorie', required: true, options: ARTICLE_CATEGORIES },
      { name: 'cover', type: 'image', label: 'Image principale', hint: 'Affichée en haut de l’article et dans la liste des actualités.' },
      { name: 'excerpt', type: 'textarea', label: 'Résumé', max: 300, hint: 'Deux ou trois phrases, affichées dans la liste des actualités. Laissez vide pour reprendre le début du texte.' },
      { name: 'body', type: 'richtext', label: 'Texte', required: true },
    ],
  },

  chien: {
    id: 'chien',
    label: 'Chiens',
    singulier: 'chien',
    nouveau: 'Nouveau chien',
    admin: '/admin/chiens',
    public: '/chiens',
    listField: 'dogStatus',
    thumbField: 'cover',
    quickFields: ['dogStatus'],
    summaryField: 'character',
    beforeSave: dogBeforeSave,
    fields: [
      { name: 'title', type: 'text', label: 'Nom du chien', required: true, max: 60, section: 'Identité' },
      { name: 'dogStatus', type: 'select', label: 'Situation', required: true, options: DOG_STATUS, section: 'Identité',
        hint: 'Décide sur quelle page du site il apparaît : « Adopter », « Nos adoptés » ou « Ils nous ont quittés ».' },
      { name: 'race', type: 'select', label: 'Race', options: DOG_BREEDS, section: 'Identité' },
      { name: 'sex', type: 'select', label: 'Sexe', options: DOG_SEX, section: 'Identité' },
      { name: 'birthDate', type: 'date', label: 'Date de naissance', section: 'Identité',
        hint: 'Approximative si on ne la connaît pas : l’âge est calculé et mis à jour automatiquement.' },
      { name: 'color', type: 'text', label: 'Robe (couleur)', max: 60, section: 'Identité', hint: 'Ex. : tricolore, bleu merle, sable…' },
      { name: 'location', type: 'text', label: 'Où se trouve-t-il ?', max: 80, section: 'Identité', hint: 'Département ou ville de sa famille d’accueil. Ex. : Région de Lille.' },
      { name: 'adoptedAt', type: 'date', label: 'Date d’adoption', section: 'Identité', hint: 'Remplie automatiquement quand la situation passe à « Adopté ».' },

      { name: 'sterilized', type: 'boolean', label: 'Stérilisé(e)', section: 'Santé' },
      { name: 'identified', type: 'boolean', label: 'Identifié(e) (puce)', section: 'Santé' },
      { name: 'vaccinated', type: 'boolean', label: 'Vaccins à jour', section: 'Santé' },
      { name: 'health', type: 'textarea', label: 'Santé : bon à savoir', max: 300, section: 'Santé', hint: 'Traitement, régime, suivi vétérinaire… Laissez vide si rien de particulier.' },

      { name: 'okDogs', type: 'select', label: 'S’entend avec les chiens', options: COMPATIBILITE, section: 'Caractère' },
      { name: 'okCats', type: 'select', label: 'S’entend avec les chats', options: COMPATIBILITE, section: 'Caractère' },
      { name: 'okKids', type: 'select', label: 'S’entend avec les enfants', options: COMPATIBILITE, section: 'Caractère' },
      { name: 'character', type: 'textarea', label: 'En quelques mots', max: 250, section: 'Caractère', hint: 'Affiché sur sa carte. Ex. : « Doux et câlin, un peu timide au début. »' },
      { name: 'needs', type: 'textarea', label: 'La famille idéale', max: 300, section: 'Caractère', hint: 'Ex. : maison avec jardin, présence fréquente, pas de jeunes enfants…' },

      { name: 'cover', type: 'image', label: 'Photo principale', required: true, section: 'Photos', hint: 'La plus belle photo : elle apparaît sur sa carte et en haut de sa fiche.' },
      { name: 'gallery', type: 'gallery', label: 'Autres photos', section: 'Photos', hint: 'Jusqu’à 20 photos, dans l’ordre de votre choix.' },

      { name: 'body', type: 'richtext', label: 'Son histoire', section: 'Son histoire' },
    ],
  },
}

/** Adresses déjà utilisées par le site : une page ne peut pas les prendre. */
export const RESERVED_SLUGS = ['admin', 'media', 'assets', 'adopter', 'nos-adoptes', 'ils-nous-ont-quittes', 'chiens',
  'actualites', 'sitemap.xml', 'robots.txt', 'favicon.ico', 'apercu', 'connexion', 'recherche',
  'panier-retraite', 'images', 'fonts']

CONTENT_TYPES.page = {
  id: 'page',
  label: 'Pages',
  singulier: 'page',
  nouveau: 'Nouvelle page',
  feminin: true,
  admin: '/admin/pages',
  public: '',
  summaryField: 'intro',
  reservedSlugs: RESERVED_SLUGS,
  fields: [
    { name: 'title', type: 'text', label: 'Titre de la page', required: true, max: 120 },
    { name: 'intro', type: 'textarea', label: 'Introduction', max: 300,
      hint: 'Une ou deux phrases sous le titre, en plus gros. Facultatif.' },
    { name: 'hideTitle', type: 'boolean', label: 'Ne pas afficher le grand titre (utile pour la page d’accueil)' },
    { name: 'blocks', type: 'blocks', label: 'Contenu de la page', required: true, section: 'Contenu de la page' },
  ],
}

/** Champs « Référencement Google », communs à tous les types. */
export const SEO_FIELDS = [
  { name: 'seoTitle', type: 'text', label: 'Titre pour Google', max: 70, hint: 'Laissez vide pour reprendre le titre.' },
  { name: 'seoDescription', type: 'textarea', label: 'Description pour Google', max: 160, hint: 'Laissez vide pour reprendre le résumé.' },
  { name: 'seoImage', type: 'image', label: 'Image de partage (Facebook…)', hint: 'Laissez vide pour reprendre l’image principale.' },
]

/** Statuts de publication (formulés pour convenir à tous les types). */
export const STATUS_LABELS = {
  draft: 'Brouillon',
  pending: 'En relecture',
  scheduled: 'Programmé',
  published: 'En ligne',
  archived: 'Archivé',
}

/** Type de contenu d'après l'adresse de l'admin (/admin/actualites/… → article). @param {string} url */
export function typeFromAdminUrl(url) {
  // Les navigations côté navigateur appellent « …/actualites.data » : on retire ce suffixe.
  const path = new URL(url).pathname.replace(/\.data$/, '')
  const t = Object.values(CONTENT_TYPES).find((x) => path === x.admin || path.startsWith(`${x.admin}/`))
  if (!t) throw new Response('Type de contenu inconnu.', { status: 404 })
  return t
}

/** @param {string} id */
export function getContentType(id) {
  const t = CONTENT_TYPES[id]
  if (!t) throw new Response('Type de contenu inconnu.', { status: 404 })
  return t
}

/**
 * Version du type envoyable au navigateur (sans les fonctions comme beforeSave,
 * que React Router ne sait pas transmettre).
 * @param {ContentType} type
 */
export function serializableType(type) {
  const { beforeSave, ...reste } = type
  return reste
}

/** Champ d'un type. @param {ContentType} type @param {string} name */
export function getField(type, name) {
  return type.fields.find((f) => f.name === name)
}
