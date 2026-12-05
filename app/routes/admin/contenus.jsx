import { useEffect, useState } from 'react'
import { data, Form, Link, redirect, useNavigation, useSearchParams } from 'react-router'
import { and, count, desc, eq, inArray, isNotNull, isNull, like, ne, or, sql } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { canEdit, createEntry, saveEntry, trashEntries } from '~/lib/content.server.js'
import { can } from '~/lib/permissions.js'
import { STATUS_LABELS, typeFromAdminUrl } from '~/content/types.js'
import { EntryStatus } from '~/components/EntryStatus.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { Alert, Button, Card, PageHeader, formatDate } from '~/components/ui.jsx'

// Liste générique des contenus d'un type (actualités, et plus tard chiens, pages…).

export const meta = ({ loaderData }) => [{ title: `${loaderData?.type.label ?? 'Contenus'} · APCS` }]

const PAR_PAGE = 30
const FILTRES = [
  ['', 'Tous'], ['draft', 'Brouillons'], ['pending', 'En relecture'], ['scheduled', 'Programmés'],
  ['published', 'Publiés'], ['archived', 'Archivés'], ['corbeille', 'Corbeille'],
]

export async function loader({ request, context }) {
  const user = currentUser(context)
  const type = typeFromAdminUrl(request.url)
  const p = new URL(request.url).searchParams
  const statut = p.get('statut') ?? ''
  const q = (p.get('q') ?? '').trim().replace(/[%_]/g, '')
  const page = Math.max(1, Number(p.get('page')) || 1)

  const conds = [eq(schema.entries.type, type.id)]
  if (statut === 'corbeille') conds.push(isNotNull(schema.entries.deletedAt))
  else {
    conds.push(isNull(schema.entries.deletedAt))
    if (statut in STATUS_LABELS) conds.push(eq(schema.entries.status, statut))
    else conds.push(ne(schema.entries.status, 'archived')) // « Tous » : sans les archives
  }
  if (q) conds.push(like(schema.entries.title, `%${q}%`))

  const db = getDb()
  const [items, total, parStatut, corbeille] = await db.batch([
    db.select({
      id: schema.entries.id, title: schema.entries.title, status: schema.entries.status, slug: schema.entries.slug,
      draft: sql`${schema.entries.draft} IS NOT NULL`.as('a_brouillon'), data: sql`${schema.entries.data} IS NOT NULL`.as('a_ligne'),
      category: sql`json_extract(coalesce(${schema.entries.draft}, ${schema.entries.data}), '$.category')`.as('categorie'),
      authorId: schema.entries.authorId, authorName: schema.users.name,
      publishAt: schema.entries.publishAt, publishedAt: schema.entries.publishedAt, updatedAt: schema.entries.updatedAt, deletedAt: schema.entries.deletedAt,
    }).from(schema.entries).leftJoin(schema.users, eq(schema.entries.authorId, schema.users.id))
      .where(and(...conds)).orderBy(desc(schema.entries.updatedAt)).limit(PAR_PAGE).offset((page - 1) * PAR_PAGE),
    db.select({ n: count() }).from(schema.entries).where(and(...conds)),
    db.select({ status: schema.entries.status, n: count() }).from(schema.entries)
      .where(and(eq(schema.entries.type, type.id), isNull(schema.entries.deletedAt))).groupBy(schema.entries.status),
    db.select({ n: count() }).from(schema.entries).where(and(eq(schema.entries.type, type.id), isNotNull(schema.entries.deletedAt))),
  ])
  const compteurs = Object.fromEntries(parStatut.map((r) => [r.status, r.n]))
  compteurs[''] = parStatut.filter((r) => r.status !== 'archived').reduce((s, r) => s + r.n, 0)
  compteurs.corbeille = corbeille[0]?.n ?? 0
  const n = total[0]?.n ?? 0

  return {
    type, statut, q, page, pages: Math.max(1, Math.ceil(n / PAR_PAGE)), compteurs,
    items: items.map((e) => ({ ...e, modifiable: canEdit(user, e) })),
    droits: { creer: can(user, 'content.create'), publier: can(user, 'content.publish'), supprimer: can(user, 'content.delete') },
  }
}

export async function action({ request, context }) {
  const user = currentUser(context)
  const type = typeFromAdminUrl(request.url)
  assertSameOrigin(request)
  const form = await request.formData()
  const intent = String(form.get('intent') ?? '')

  if (intent === 'create') {
    const entry = await createEntry(request, user, type.id)
    throw redirect(`${type.admin}/${entry.id}`)
  }

  const ids = form.getAll('ids').map(String).slice(0, 100)
  if (!ids.length) return data({ error: 'Cochez au moins un contenu.' }, { status: 400 })
  const valides = (await getDb().select({ id: schema.entries.id }).from(schema.entries)
    .where(and(inArray(schema.entries.id, ids), eq(schema.entries.type, type.id))).all()).map((e) => e.id)

  if (['trash', 'restore', 'delete'].includes(intent)) {
    const r = await trashEntries(request, user, valides, intent)
    return r.error ? data(r, { status: 400 }) : r
  }
  if (intent === 'archive' || intent === 'unarchive') {
    let ok = 0
    const erreurs = []
    for (const id of valides) {
      const r = await saveEntry(request, user, id, { intent })
      if (r.ok) ok++
      else erreurs.push(r.error)
    }
    if (!ok) return data({ error: erreurs[0] ?? 'Aucun contenu modifié.' }, { status: 400 })
    return { ok: `${ok} contenu${ok > 1 ? 's' : ''} ${intent === 'archive' ? 'archivé' : 'désarchivé'}${ok > 1 ? 's' : ''}.` }
  }
  return data({ error: 'Action inconnue.' }, { status: 400 })
}

export default function Contenus({ loaderData, actionData }) {
  const { type, statut, q, page, pages, compteurs, items, droits } = loaderData
  const [params] = useSearchParams()
  const [coches, setCoches] = useState(/** @type {string[]} */ ([]))
  const busy = useNavigation().state === 'submitting'
  useActionToast(actionData)
  useEffect(() => { if (actionData?.ok) setCoches([]) }, [actionData])
  const lien = (changes) => { const s = new URLSearchParams(params); for (const [k, v] of Object.entries(changes)) v ? s.set(k, v) : s.delete(k); return `?${s}` }
  const corbeille = statut === 'corbeille'
  const basculer = (id) => setCoches((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))

  return (
    <>
      <PageHeader title={type.label}>
        {droits.creer && (
          <Form method="post"><Button name="intent" value="create">+ {type.nouveau}</Button></Form>
        )}
      </PageHeader>

      <nav aria-label="Filtrer par statut" className="mb-5 flex flex-wrap gap-2">
        {FILTRES.map(([v, l]) => (
          <Link key={v} to={lien({ statut: v, page: '' })} aria-current={statut === v ? 'page' : undefined}
            className={`min-h-11 rounded-full px-4 py-2.5 font-bold no-underline ${statut === v ? 'bg-marine text-white' : 'border-2 border-bordure bg-white text-marine'}`}>
            {l} <span className="font-semibold opacity-75">({compteurs[v] ?? 0})</span>
          </Link>
        ))}
      </nav>

      <Form method="get" className="mb-5 flex flex-wrap items-end gap-3">
        {statut && <input type="hidden" name="statut" value={statut} />}
        <label className="flex flex-col gap-1.5 font-bold">Rechercher un titre
          <input type="search" name="q" defaultValue={q} className="min-h-12 w-80 max-w-full rounded-xl border-2 border-bordure bg-white px-4 font-normal" />
        </label>
        <Button type="submit" variant="secondaire">Rechercher</Button>
      </Form>

      {actionData?.error && <div className="mb-5"><Alert type="erreur">{actionData.error}</Alert></div>}

      {items.length === 0 ? (
        <Card><p className="text-discret">{q ? 'Aucun résultat.' : corbeille ? 'La corbeille est vide.' : `Aucun contenu ici pour le moment.`}</p></Card>
      ) : (
        <Form method="post" onSubmit={(e) => {
          const v = /** @type {any} */ (e.nativeEvent).submitter?.value
          if (v === 'delete' && !confirm('Supprimer définitivement ? Ce n’est pas réversible.')) e.preventDefault()
        }}>
          {(droits.publier || droits.supprimer) && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-bordure bg-white px-4 py-3">
              <span className="mr-auto text-discret">{coches.length ? `${coches.length} sélectionné${coches.length > 1 ? 's' : ''}` : 'Cochez des lignes pour agir sur plusieurs à la fois.'}</span>
              {corbeille ? (
                droits.supprimer && <>
                  <Button name="intent" value="restore" variant="secondaire" disabled={busy || !coches.length} className="min-h-11">Restaurer</Button>
                  <Button name="intent" value="delete" variant="danger" disabled={busy || !coches.length} className="min-h-11">Supprimer définitivement</Button>
                </>
              ) : (
                <>
                  {droits.publier && statut !== 'archived' && <Button name="intent" value="archive" variant="secondaire" disabled={busy || !coches.length} className="min-h-11">Archiver</Button>}
                  {droits.publier && statut === 'archived' && <Button name="intent" value="unarchive" variant="secondaire" disabled={busy || !coches.length} className="min-h-11">Désarchiver</Button>}
                  {droits.supprimer && <Button name="intent" value="trash" variant="danger" disabled={busy || !coches.length} className="min-h-11">Mettre à la corbeille</Button>}
                </>
              )}
            </div>
          )}

          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[760px] text-left">
              <thead className="border-b border-bordure bg-fond text-sm text-discret">
                <tr>
                  <th className="w-12 px-4 py-3"><span className="sr-only">Sélection</span></th>
                  <th className="px-4 py-3">Titre</th><th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3">Auteur</th><th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bordure">
                {items.map((e) => (
                  <tr key={e.id} className={coches.includes(e.id) ? 'bg-ciel/50' : ''}>
                    <td className="px-4 py-3">
                      <input type="checkbox" name="ids" value={e.id} checked={coches.includes(e.id)} onChange={() => basculer(e.id)}
                        aria-label={`Sélectionner ${e.title || 'Sans titre'}`} className="size-5 accent-bleu" />
                    </td>
                    <td className="px-4 py-3">
                      {e.modifiable && !corbeille
                        ? <Link to={`${type.admin}/${e.id}`} className="font-bold text-marine underline-offset-4 hover:underline">{e.title || 'Sans titre'}</Link>
                        : <span className="font-bold">{e.title || 'Sans titre'}</span>}
                      {!!e.draft && !!e.data && <span className="ml-2 text-sm font-semibold text-alerte">· modifications non publiées</span>}
                      {e.category && <span className="block text-sm text-discret">{type.fields.find((f) => f.name === 'category')?.options?.find((o) => o.value === e.category)?.label}</span>}
                    </td>
                    <td className="px-4 py-3"><EntryStatus entry={e} /></td>
                    <td className="px-4 py-3 text-sm">{e.authorName ?? '—'}</td>
                    <td className="px-4 py-3 text-sm">
                      {e.status === 'scheduled' ? <>Prévu le {formatDate(e.publishAt)}</>
                        : e.publishedAt ? <>Publié le {formatDate(e.publishedAt, false)}</>
                        : <>Modifié le {formatDate(e.updatedAt)}</>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </Form>
      )}

      {corbeille && <p className="mt-4 text-sm text-discret">Les contenus restent 30 jours dans la corbeille, puis sont supprimés automatiquement.</p>}
      {statut === 'archived' && <p className="mt-4 text-sm text-discret">Les contenus archivés ne sont plus dans les listes du site, mais leur page reste accessible (et ils figurent dans la page « Archives »).</p>}

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4">
          {page > 1 && <Link to={lien({ page: String(page - 1) })} className="font-bold text-bleu underline underline-offset-4">← Précédents</Link>}
          <span>Page {page} sur {pages}</span>
          {page < pages && <Link to={lien({ page: String(page + 1) })} className="font-bold text-bleu underline underline-offset-4">Suivants →</Link>}
        </nav>
      )}
    </>
  )
}
