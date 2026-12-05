import { and, count, eq, ne } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { ADMIN_ROLE } from './permissions.js'

/** @param {string} email */
export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase()
}

/** @param {string} email */
export async function findUserByEmail(email) {
  return getDb().select().from(schema.users).where(eq(schema.users.email, normalizeEmail(email))).get()
}

export async function countUsers() {
  const row = await getDb().select({ n: count() }).from(schema.users).get()
  return row?.n ?? 0
}

/** Nombre d'administrateurs actifs (hors un compte donné). @param {string} [exceptId] */
export async function countActiveAdmins(exceptId) {
  const conds = [eq(schema.users.roleId, ADMIN_ROLE), eq(schema.users.status, 'active')]
  if (exceptId) conds.push(ne(schema.users.id, exceptId))
  const row = await getDb().select({ n: count() }).from(schema.users).where(and(...conds)).get()
  return row?.n ?? 0
}

export async function listRoles() {
  return getDb().select().from(schema.roles).orderBy(schema.roles.createdAt, schema.roles.name).all()
}
