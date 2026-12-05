// Dates en heure de Paris (l'admin saisit des heures locales, la base stocke des millisecondes UTC).

const TZ = 'Europe/Paris'

/** Décalage (ms) de Paris par rapport à UTC à un instant donné. @param {number} ms */
function parisOffset(ms) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(new Date(ms)).map((p) => [p.type, p.value]))
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second)
  return asUtc - Math.floor(ms / 1000) * 1000
}

/**
 * « 2026-12-12T09:00 » (heure de Paris, champ datetime-local) → millisecondes UTC.
 * @param {string} value
 * @returns {number | null}
 */
export function parisLocalToMs(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value ?? '')
  if (!m) return null
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])
  // Deux passes pour tomber juste autour des changements d'heure.
  let ms = guess - parisOffset(guess)
  ms = guess - parisOffset(ms)
  return ms
}

/** Millisecondes UTC → « 2026-12-12T09:00 » en heure de Paris (pour pré-remplir le champ). @param {number} ms */
export function msToParisLocal(ms) {
  const local = new Date(ms + parisOffset(ms))
  return local.toISOString().slice(0, 16)
}
