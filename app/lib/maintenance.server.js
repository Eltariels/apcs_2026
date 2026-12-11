import { env } from 'cloudflare:workers'
import { and, isNotNull, lt, or } from 'drizzle-orm'
import { getDb, schema } from './db.server.js'
import { logActivity } from './activity.server.js'
import { deleteObjects, mediaKeys } from './media.server.js'
import { purgeAbandonedEntries, purgeTrashedEntries } from './content.server.js'
import { purgeNotFound } from './redirects.server.js'

// Tâches automatiques (Cron Triggers de Cloudflare, voir wrangler.jsonc et workers/app.js).

const JOUR = 86400000
const SYSTEME = new Request('https://cron.local/')

/** Durées de conservation. */
export const CONSERVATION = {
  corbeilleJours: 30,
  journalActiviteMois: 24,
  journalErreursJours: 90,
  sauvegardes: 8, // 8 sauvegardes hebdomadaires = 2 mois
}

/** Nettoyage quotidien. Renvoie ce qui a été supprimé. */
export async function runCleanup() {
  const db = getDb()
  const now = Date.now()
  const r = {}

  r.sessions = (await db.delete(schema.sessions).where(lt(schema.sessions.expiresAt, now)))?.meta?.changes ?? 0
  r.liensReinit = (await db.delete(schema.passwordResets)
    .where(or(lt(schema.passwordResets.expiresAt, now - 7 * JOUR), and(isNotNull(schema.passwordResets.usedAt), lt(schema.passwordResets.usedAt, now - 7 * JOUR)))))?.meta?.changes ?? 0
  r.journal = (await db.delete(schema.activityLog).where(lt(schema.activityLog.createdAt, now - CONSERVATION.journalActiviteMois * 30 * JOUR)))?.meta?.changes ?? 0
  r.erreurs = (await db.delete(schema.errorLog).where(lt(schema.errorLog.createdAt, now - CONSERVATION.journalErreursJours * JOUR)))?.meta?.changes ?? 0

  // Images dans la corbeille depuis plus de 30 jours.
  const vieilles = await db.select().from(schema.media)
    .where(and(isNotNull(schema.media.deletedAt), lt(schema.media.deletedAt, now - CONSERVATION.corbeilleJours * JOUR))).all()
  if (vieilles.length) {
    await deleteObjects(vieilles.flatMap(mediaKeys))
    await db.delete(schema.media).where(and(isNotNull(schema.media.deletedAt), lt(schema.media.deletedAt, now - CONSERVATION.corbeilleJours * JOUR)))
  }
  r.images = vieilles.length
  r.contenus = await purgeTrashedEntries(CONSERVATION.corbeilleJours)
  r.abandonnes = await purgeAbandonedEntries()
  r.introuvables = await purgeNotFound()

  const total = r.images + r.contenus + r.journal + r.erreurs
  if (total > 0) {
    await logActivity(SYSTEME, {
      userLabel: 'Système', action: 'system.cleanup',
      summary: `Nettoyage automatique : ${r.images} image(s) et ${r.contenus} contenu(s) supprimés de la corbeille, ${r.journal} ancienne(s) ligne(s) de journal, ${r.erreurs} erreur(s) anciennes`,
      details: r,
    })
  }
  return r
}

// --- Sauvegardes --------------------------------------------------------------
// Export complet de la base en JSON compressé, rangé dans R2 (dossier backups/,
// jamais servi publiquement). Téléchargeable depuis l'admin (Sauvegardes).

const TABLES = ['roles', 'users', 'media', 'media_usage', 'entries', 'revisions', 'settings', 'redirects', 'activity_log']

/** @param {string} [declencheur] */
export async function createBackup(declencheur = 'automatique', user = null) {
  const tables = {}
  for (const t of TABLES) {
    const { results } = await env.DB.prepare(`SELECT * FROM ${t}`).all()
    tables[t] = results
  }
  const json = JSON.stringify({ application: 'apcs-cms', version: 1, creeLe: new Date().toISOString(), tables })
  const gz = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const nom = `apcs-${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}-${p(d.getUTCHours())}${p(d.getUTCMinutes())}.json.gz`
  await env.MEDIA.put(`backups/${nom}`, gz, { httpMetadata: { contentType: 'application/gzip' }, customMetadata: { declencheur } })

  // On ne garde que les plus récentes.
  const liste = await listBackups()
  const enTrop = liste.slice(CONSERVATION.sauvegardes)
  if (enTrop.length) await env.MEDIA.delete(enTrop.map((b) => `backups/${b.nom}`))

  await logActivity(SYSTEME, {
    user, userLabel: user ? undefined : 'Système', action: 'system.backup',
    summary: `Sauvegarde ${declencheur} de la base (${Math.round(gz.byteLength / 1024)} Ko)`,
  })
  return nom
}

export async function listBackups() {
  const res = await env.MEDIA.list({ prefix: 'backups/', limit: 100 })
  return res.objects
    .map((o) => ({ nom: o.key.slice('backups/'.length), taille: o.size, date: o.uploaded.getTime(), declencheur: o.customMetadata?.declencheur ?? '' }))
    .sort((a, b) => b.date - a.date)
}

/** @param {string} nom */
export async function getBackup(nom) {
  if (!/^apcs-[\d-]+\.json\.gz$/.test(nom)) return null
  return env.MEDIA.get(`backups/${nom}`)
}
