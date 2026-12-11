import { Form, Link, useSearchParams } from 'react-router'
import { and, count, desc, eq, gte, isNull, lt } from 'drizzle-orm'
import { requirePermission } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { ACTION_LABELS, FIELD_LABELS } from '~/lib/actions.js'
import { Button, Card, PageHeader, Select, formatDate } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Journal d’activité · APCS' }]

const PAR_PAGE = 50

/** "2026-12-05" → début de journée à Paris (approximation UTC+1, suffisante pour un filtre). */
function dayStart(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return null
  return Date.parse(`${value}T00:00:00+01:00`)
}

export async function loader({ request, context }) {
  requirePermission(context, 'logs.view')
  const p = new URL(request.url).searchParams
  const page = Math.max(1, Number(p.get('page')) || 1)
  const conds = []
  const compte = p.get('compte')
  if (compte === 'anonyme') conds.push(isNull(schema.activityLog.userId))
  else if (compte) conds.push(eq(schema.activityLog.userId, compte))
  if (p.get('action')) conds.push(eq(schema.activityLog.action, p.get('action')))
  const du = dayStart(p.get('du'))
  const au = dayStart(p.get('au'))
  if (du) conds.push(gte(schema.activityLog.createdAt, du))
  if (au) conds.push(lt(schema.activityLog.createdAt, au + 86400000))
  const where = conds.length ? and(...conds) : undefined

  const db = getDb()
  const [entrees, total, comptes] = await Promise.all([
    db.select().from(schema.activityLog).where(where).orderBy(desc(schema.activityLog.createdAt))
      .limit(PAR_PAGE).offset((page - 1) * PAR_PAGE).all(),
    db.select({ n: count() }).from(schema.activityLog).where(where).get(),
    db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).orderBy(schema.users.name).all(),
  ])
  return { entrees, total: total?.n ?? 0, page, pages: Math.max(1, Math.ceil((total?.n ?? 0) / PAR_PAGE)), comptes }
}

function Detail({ details }) {
  if (!details || typeof details !== 'object') return null
  const lignes = Object.entries(details)
  if (!lignes.length) return null
  const estDiff = lignes.every(([, v]) => v && typeof v === 'object' && 'avant' in v)
  const fmt = (v) => (Array.isArray(v) ? v.join(', ') || '—' : v === null || v === '' ? '—' : String(v))
  return (
    <details className="mt-2">
      <summary className="cursor-pointer font-semibold text-bleu">Voir le détail</summary>
      {estDiff ? (
        <table className="mt-2 w-full text-sm">
          <thead><tr className="text-left text-discret"><th className="pr-4">Champ</th><th className="pr-4">Avant</th><th>Après</th></tr></thead>
          <tbody>
            {lignes.map(([k, v]) => (
              <tr key={k} className="align-top"><td className="pr-4 font-semibold">{FIELD_LABELS[k] ?? k}</td><td className="pr-4">{fmt(v.avant)}</td><td>{fmt(v.apres)}</td></tr>
            ))}
          </tbody>
        </table>
      ) : (
        <pre className="mt-2 overflow-x-auto rounded-lg bg-fond p-3 text-xs">{JSON.stringify(details, null, 2)}</pre>
      )}
    </details>
  )
}

export default function Journal({ loaderData }) {
  const { entrees, total, page, pages, comptes } = loaderData
  const [params] = useSearchParams()
  const lienPage = (n) => { const q = new URLSearchParams(params); q.set('page', String(n)); return `?${q}` }

  return (
    <>
      <PageHeader title="Journal d’activité" description={`${total} action${total > 1 ? 's' : ''} enregistrée${total > 1 ? 's' : ''}`} />

      <Card className="mb-6">
        {/* Les filtres passent à la ligne selon la largeur de l'écran. */}
        <Form method="get" className="flex flex-wrap items-end gap-4">
          <Select label="Compte" name="compte" className="flex-1 basis-52" defaultValue={params.get('compte') ?? ''}
            options={[{ value: '', label: 'Tous les comptes' }, { value: 'anonyme', label: 'Non connecté' }, ...comptes.map((c) => ({ value: c.id, label: c.name }))]} />
          <Select label="Action" name="action" className="flex-[2] basis-64" defaultValue={params.get('action') ?? ''}
            options={[{ value: '', label: 'Toutes les actions' }, ...Object.entries(ACTION_LABELS).map(([value, label]) => ({ value, label }))]} />
          <label className="flex min-w-0 flex-1 basis-40 flex-col gap-1.5 font-bold">Du
            <input type="date" name="du" defaultValue={params.get('du') ?? ''} className="min-h-12 w-full rounded-xl border-2 border-bordure bg-white px-3 font-normal" />
          </label>
          <label className="flex min-w-0 flex-1 basis-40 flex-col gap-1.5 font-bold">Au
            <input type="date" name="au" defaultValue={params.get('au') ?? ''} className="min-h-12 w-full rounded-xl border-2 border-bordure bg-white px-3 font-normal" />
          </label>
          <div className="flex gap-2"><Button type="submit">Filtrer</Button><Link to="?" className="inline-flex min-h-12 items-center px-2 font-bold text-bleu underline underline-offset-4">Effacer</Link></div>
        </Form>
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-left">
          <thead className="border-b border-bordure bg-fond text-sm text-discret">
            <tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Compte</th><th className="px-5 py-3">Action</th><th className="px-5 py-3">Description</th><th className="px-5 py-3">Adresse IP</th></tr>
          </thead>
          <tbody className="divide-y divide-bordure align-top">
            {entrees.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-discret">Aucune action pour ces critères.</td></tr>}
            {entrees.map((a) => (
              <tr key={a.id}>
                <td className="px-5 py-4 text-sm whitespace-nowrap">{formatDate(a.createdAt)}</td>
                <td className="px-5 py-4 text-sm">{a.userLabel ?? 'Non connecté'}</td>
                <td className="px-5 py-4 text-sm font-semibold whitespace-nowrap">{ACTION_LABELS[a.action] ?? a.action}</td>
                <td className="px-5 py-4">{a.summary}<Detail details={a.details} /></td>
                <td className="px-5 py-4 font-mono text-xs">{a.ip ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4">
          {page > 1 && <Link to={lienPage(page - 1)} className="font-bold text-bleu underline underline-offset-4">← Plus récent</Link>}
          <span>Page {page} sur {pages}</span>
          {page < pages && <Link to={lienPage(page + 1)} className="font-bold text-bleu underline underline-offset-4">Plus ancien →</Link>}
        </nav>
      )}
    </>
  )
}
