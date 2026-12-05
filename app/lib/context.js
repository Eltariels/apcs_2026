import { createContext } from 'react-router'

/**
 * Compte connecté, posé par le middleware de l'admin.
 * @typedef {{ id: string, email: string, name: string, roleId: string, roleName: string,
 *   permissions: string[], status: string }} CurrentUser
 */

/** @type {import('react-router').RouterContext<CurrentUser | null>} */
export const userContext = createContext(null)
