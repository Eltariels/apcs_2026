// Réglages du site (coordonnées, textes communs…), modifiables dans « Réglages ».
// Partagé serveur / interface.

/** @type {import('./fields.js').FieldDef[]} */
export const SITE_SETTINGS = [
  { name: 'siteName', type: 'text', label: 'Nom court', required: true, max: 40, default: 'APCS', section: 'L’association',
    hint: 'Affiché en haut du site et dans l’onglet du navigateur.' },
  { name: 'siteSubtitle', type: 'text', label: 'Sous-titre sous le nom', max: 40, default: 'Colleys & Shetland', section: 'L’association',
    hint: 'Petit texte en capitales sous « APCS », en haut à gauche du site.' },
  { name: 'siteFullName', type: 'text', label: 'Nom complet', max: 150, section: 'L’association',
    default: 'Association pour la Protection des Colleys et des Shetland' },
  { name: 'motto', type: 'text', label: 'Devise', max: 80, default: 'Ensemble, pour eux.', section: 'L’association',
    hint: 'Écrite en italique dans le bas de page.' },
  { name: 'tagline', type: 'textarea', label: 'Phrase de présentation', max: 200, section: 'L’association',
    default: 'Nous recueillons et faisons adopter les colleys et shetlands abandonnés.',
    hint: 'Une phrase qui résume l’association (bas de page, Google).' },
  { name: 'logo', type: 'image', label: 'Logo', section: 'L’association', hint: 'Laissez vide pour afficher le nom court et le sous-titre à la place.' },
  { name: 'footerNote', type: 'text', label: 'Phrase tout en bas du site', max: 120, default: 'Ensemble pour la protection animale', section: 'L’association',
    hint: 'Affichée après « © année APCS · ».' },

  { name: 'phone1', type: 'tel', label: 'Téléphone principal', required: true, default: '06 80 24 86 54', section: 'Nous joindre',
    hint: 'Affiché en grand partout sur le site, avec un bouton « Appeler ».' },
  { name: 'phone1Label', type: 'text', label: 'Qui répond au téléphone principal ?', max: 60, section: 'Nous joindre', placeholder: 'Ex. : Adoptions' },
  { name: 'phone2', type: 'tel', label: 'Deuxième téléphone', default: '06 87 01 41 35', section: 'Nous joindre' },
  { name: 'phone2Label', type: 'text', label: 'Qui répond au deuxième téléphone ?', max: 60, section: 'Nous joindre', placeholder: 'Ex. : Familles d’accueil' },
  { name: 'email', type: 'email', label: 'Email de contact', default: 'bureau.apcs@aol.com', section: 'Nous joindre' },
  { name: 'emailText', type: 'text', label: 'Phrase sous l’email', max: 120, default: 'Un bénévole vous répondra.', section: 'Nous joindre' },
  { name: 'hours', type: 'textarea', label: 'Quand nous appeler', max: 300, section: 'Nous joindre',
    default: 'Vous pouvez nous appeler tous les jours de 9 h à 19 h. Laissez un message, nous vous rappelons.' },
  { name: 'address', type: 'textarea', label: 'Adresse postale', max: 300, section: 'Nous joindre',
    hint: 'Pour le courrier et les chèques. Laissez vide pour ne pas l’afficher.' },

  { name: 'donText', type: 'textarea', label: 'Comment faire un don', max: 600, section: 'Dons',
    default: 'Pour faire un don, appelez-nous : nous vous communiquerons le RIB de l’association. Vous pouvez aussi envoyer un chèque à l’ordre de l’APCS.',
    hint: 'Le RIB n’est jamais affiché sur le site : il est communiqué sur demande.' },

  { name: 'facebook', type: 'url', label: 'Page Facebook', section: 'Réseaux sociaux', placeholder: 'https://www.facebook.com/…' },
  { name: 'instagram', type: 'url', label: 'Compte Instagram', section: 'Réseaux sociaux', placeholder: 'https://www.instagram.com/…' },

  { name: 'seoDescription', type: 'textarea', label: 'Description pour Google', max: 160, section: 'Référencement Google',
    hint: 'Utilisée pour les pages qui n’ont pas leur propre description.' },
  { name: 'seoImage', type: 'image', label: 'Image de partage par défaut', section: 'Référencement Google',
    hint: 'Affichée quand on partage le site sur Facebook (si la page n’a pas sa propre image).' },
]

/** Clés de la table « settings ». */
export const SETTINGS_KEYS = { site: 'site', menus: 'menus', plugins: 'plugins' }
