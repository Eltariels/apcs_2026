// Types de contenus du CMS (comme les « types de publication » de WordPress).
// Partagé serveur / interface. Pour ajouter un type (chiens, pages…), on le déclare ici.

/**
 * @typedef {{ name: string, type: 'text'|'textarea'|'richtext'|'image'|'select', label: string,
 *   required?: boolean, max?: number, hint?: string, options?: { value: string, label: string }[] }} FieldDef
 * @typedef {{ id: string, label: string, singulier: string, nouveau: string, feminin?: boolean,
 *   admin: string, public: string, fields: FieldDef[] }} ContentType
 */

export const ARTICLE_CATEGORIES = [
  { value: 'vie-association', label: 'Vie de l’association' },
  { value: 'conseils', label: 'Conseils' },
  { value: 'adoptes', label: 'Nouvelles des adoptés' },
  { value: 'sos', label: 'S.O.S' },
  { value: 'evenements', label: 'Événements' },
]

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
    fields: [
      { name: 'title', type: 'text', label: 'Titre', required: true, max: 150 },
      { name: 'category', type: 'select', label: 'Catégorie', required: true, options: ARTICLE_CATEGORIES },
      { name: 'cover', type: 'image', label: 'Image principale', hint: 'Affichée en haut de l’article et dans la liste des actualités.' },
      { name: 'excerpt', type: 'textarea', label: 'Résumé', max: 300, hint: 'Deux ou trois phrases, affichées dans la liste des actualités. Laissez vide pour reprendre le début du texte.' },
      { name: 'body', type: 'richtext', label: 'Texte', required: true },
    ],
  },
}

/** Champs « Référencement Google », communs à tous les types. */
export const SEO_FIELDS = [
  { name: 'seoTitle', type: 'text', label: 'Titre pour Google', max: 70, hint: 'Laissez vide pour reprendre le titre.' },
  { name: 'seoDescription', type: 'textarea', label: 'Description pour Google', max: 160, hint: 'Laissez vide pour reprendre le résumé.' },
  { name: 'seoImage', type: 'image', label: 'Image de partage (Facebook…)', hint: 'Laissez vide pour reprendre l’image principale.' },
]

export const STATUS_LABELS = {
  draft: 'Brouillon',
  pending: 'En relecture',
  scheduled: 'Programmée',
  published: 'Publiée',
  archived: 'Archivée',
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
