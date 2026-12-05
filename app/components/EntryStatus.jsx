import { STATUS_LABELS } from '~/content/types.js'

const styles = {
  draft: 'bg-fond text-discret border border-bordure',
  pending: 'bg-alerte-fond text-alerte',
  scheduled: 'bg-ciel text-marine',
  published: 'bg-succes-fond text-succes',
  archived: 'bg-[#EEE9F5] text-[#5A3F7A]',
  trash: 'bg-danger-fond text-danger',
}

/** Pastille de statut d'un contenu. */
export function EntryStatus({ entry }) {
  const key = entry.deletedAt ? 'trash' : entry.status
  const label = entry.deletedAt ? 'Corbeille' : STATUS_LABELS[entry.status] ?? entry.status
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap ${styles[key]}`}>{label}</span>
}
