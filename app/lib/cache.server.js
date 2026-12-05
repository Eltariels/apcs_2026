import { eq } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'

// Cache des pages publiques.
// Les pages sont mises en cache chez Cloudflare avec un « numéro de version » dans la clé.
// À chaque publication on incrémente ce numéro : toutes les pages sont recalculées
// à la visite suivante, partout dans le monde (le cache Cloudflare est par datacenter,
// supprimer une clé ne suffirait pas).

const KEY = 'cache_version'

export async function getCacheVersion() {
  const row = await getDb().select().from(schema.settings).where(eq(schema.settings.key, KEY)).get()
  return Number(row?.value ?? 1)
}

export async function bumpCacheVersion() {
  const v = Date.now()
  await getDb().insert(schema.settings).values({ key: KEY, value: v, updatedAt: v })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value: v, updatedAt: v } })
}

/** En-têtes des pages publiques qui acceptent d'être mises en cache. */
export const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=86400',
  'X-Apcs-Cache': 'public',
}
