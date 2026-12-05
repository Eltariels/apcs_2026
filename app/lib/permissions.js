// Liste des permissions du CMS (comme les « capabilities » de WordPress).
// Partagée entre le serveur et l'interface : ne rien importer de serveur ici.

/** @type {{ id: string, label: string, group: string }[]} */
export const PERMISSIONS = [
  { id: 'content.create', label: 'Créer des contenus', group: 'Contenus' },
  { id: 'content.edit_own', label: 'Modifier ses propres contenus', group: 'Contenus' },
  { id: 'content.edit_all', label: 'Modifier tous les contenus', group: 'Contenus' },
  { id: 'content.publish', label: 'Publier', group: 'Contenus' },
  { id: 'content.delete', label: 'Supprimer des contenus', group: 'Contenus' },
  { id: 'media.upload', label: 'Envoyer des images', group: 'Médias' },
  { id: 'media.delete', label: 'Supprimer des images', group: 'Médias' },
  { id: 'settings.manage', label: 'Modifier les réglages du site', group: 'Site' },
  { id: 'plugins.manage', label: 'Gérer les extensions et plugins', group: 'Site' },
  { id: 'users.manage', label: 'Gérer les comptes', group: 'Administration' },
  { id: 'roles.manage', label: 'Gérer les rôles', group: 'Administration' },
  { id: 'logs.view', label: 'Consulter les journaux', group: 'Administration' },
]

export const PERMISSION_IDS = PERMISSIONS.map((p) => p.id)

/** Rôle attribué aux nouvelles inscriptions. */
export const DEFAULT_ROLE = 'contributeur'
/** Rôle qui a toujours toutes les permissions. */
export const ADMIN_ROLE = 'administrateur'

export const USER_STATUS = {
  pending: 'En attente',
  active: 'Actif',
  disabled: 'Désactivé',
}

/**
 * @param {{ roleId: string, permissions: string[] } | null | undefined} user
 * @param {string} permission
 */
export function can(user, permission) {
  if (!user) return false
  if (user.roleId === ADMIN_ROLE) return true
  return user.permissions.includes(permission)
}
