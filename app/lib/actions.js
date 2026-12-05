// Libellés lisibles des actions du journal d'activité (partagé serveur / interface).
// À compléter à chaque nouvelle fonctionnalité (pages, chiens, médias…).

/** @type {Record<string, string>} */
export const ACTION_LABELS = {
  'auth.register': 'Inscription',
  'auth.login': 'Connexion',
  'auth.login_failed': 'Échec de connexion',
  'auth.logout': 'Déconnexion',
  'auth.password_reset': 'Mot de passe réinitialisé',
  'user.approve': 'Compte validé',
  'user.update': 'Compte modifié',
  'user.disable': 'Compte désactivé',
  'user.enable': 'Compte réactivé',
  'user.delete': 'Compte supprimé',
  'user.reset_link': 'Lien de réinitialisation créé',
  'profile.update': 'Profil modifié',
  'profile.password': 'Mot de passe modifié',
  'role.create': 'Rôle créé',
  'role.update': 'Rôle modifié',
  'role.delete': 'Rôle supprimé',
  'logs.purge_errors': 'Erreurs purgées',
  'media.upload': 'Image ajoutée',
  'media.update': 'Image modifiée',
  'media.replace': 'Image remplacée',
  'media.trash': 'Image mise à la corbeille',
  'media.restore': 'Image restaurée',
  'media.delete': 'Image supprimée définitivement',
  'media.purge': 'Corbeille vidée',
  'security.csrf_blocked': 'Formulaire suspect bloqué',
}

/** Noms lisibles des champs dans le détail « avant / après ». */
export const FIELD_LABELS = {
  name: 'Nom',
  email: 'Email',
  roleId: 'Rôle',
  status: 'Statut',
  description: 'Description',
  permissions: 'Permissions',
  title: 'Titre',
  alt: 'Texte alternatif',
  fichier: 'Fichier',
  dimensions: 'Dimensions',
  focalX: 'Point d’intérêt (horizontal, %)',
  focalY: 'Point d’intérêt (vertical, %)',
}
