import { useEffect, useState } from 'react'
import { data, Form, Link, redirect, useFetcher, useNavigation, useSearchParams } from 'react-router'
import { and, count, desc, eq, inArray, isNotNull, isNull, like, ne, sql } from 'drizzle-orm'
import { NOUVEAU } from '~/content/workflow.js'
import { homePage } from '~/content/modele.js'
import { Onglets } from '~/components/Onglets.jsx'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { canEdit, createEntry, saveEntry, setQuickField, trashEntries } from '~/lib/content.server.js'
import { mediaMap } from '~/lib/public.server.js'
import { getHomePageId } from '~/lib/settings.server.js'
import { can } from '~/lib/permissions.js'
import { STATUS_LABELS, getField, serializableType, typeFromAdminUrl } from '~/content/types.js'
import { focalPosition, mediaUrl } from '~/lib/format.js'
import { EntryStatus } from '~/components/EntryStatus.jsx'
import { useActionToast, useToast } from '~/components/Toast.jsx'
import { Alert, Button, Card, PageHeader, formatDate } from '~/components/ui.jsx'

// Liste générique des contenus d'un type (actualités, chiens…).

export const meta = ({ loaderData }) => [{ title: `${loaderData?.type.label ?? 'Contenus'} · APCS` }]

const PAR_PAGE = 30
const FILTRES = [
  ['', 'Tous'], ['draft', 'Brouillons'], ['pending', 'En relecture'], ['scheduled', 'Programmés'],
  ['published', 'En ligne'], ['archived', 'Archivés'], ['corbeille', 'Corbeille'],
]

/** Valeur d'un champ dans la version de travail (ou en ligne), lue directement en SQL. */
const champJson = (nom) => sql`json_extract(coalesce(${schema.entries.draft}, ${schema.entries.data}), ${`$.${nom}`})`

export async function loader({ request, context }) {
  const user = currentUser(context)
  const type = typeFromAdminUrl(request.url)
  const p = new URL(request.url).searchParams
  const statut = p.get('statut') ?? ''
  const q = (p.get('q') ?? '').trim().replace(/[%_]/g, '')
  const page = Math.max(1, Number(p.get('page')) || 1)
  const listField = type.listField ? getField(type, type.listField) : null
  const valeurFiltre = listField?.options?.some((o) => o.value === p.get('f')) ? p.get('f') : ''

  const conds = [eq(schema.entries.type, type.id), ne(schema.entries.status, NOUVEAU)]
  if (statut === 'corbeille') conds.push(isNotNull(schema.entries.deletedAt))
  else {
    conds.push(isNull(schema.entries.deletedAt))
    if (statut in STATUS_LABELS) conds.push(eq(schema.entries.status, statut))
    else conds.push(ne(schema.entries.status, 'archived')) // « Tous » : sans les archives
  }
  if (q) conds.push(like(schema.entries.title, `%${q}%`))
  if (valeurFiltre) conds.push(sql`${champJson(listField.name)} = ${valeurFiltre}`)

  const db = getDb()
  const [items, total, parStatut, corbeille] = await db.batch([
    db.select({
      id: schema.entries.id, title: schema.entries.title, status: schema.entries.status, slug: schema.entries.slug,
      draft: sql`${schema.entries.draft} IS NOT NULL`.as('a_brouillon'), data: sql`${schema.entries.data} IS NOT NULL`.as('a_ligne'),
      valeur: (listField ? champJson(listField.name) : sql`null`).as('valeur'),
      vignette: (type.thumbField ? champJson(type.thumbField) : sql`null`).as('vignette'),
      authorId: schema.entries.authorId, authorName: schema.users.name, version: schema.entries.version,
      publishAt: schema.entries.publishAt, publishedAt: schema.entries.publishedAt, updatedAt: schema.entries.updatedAt, deletedAt: schema.entries.deletedAt,
    }).from(schema.entries).leftJoin(schema.users, eq(schema.entries.authorId, schema.users.id))
      .where(and(...conds)).orderBy(desc(schema.entries.updatedAt)).limit(PAR_PAGE).offset((page - 1) * PAR_PAGE),
    db.select({ n: count() }).from(schema.entries).where(and(...conds)),
    db.select({ status: schema.entries.status, n: count() }).from(schema.entries)
      .where(and(eq(schema.entries.type, type.id), isNull(schema.entries.deletedAt), ne(schema.entries.status, NOUVEAU))).groupBy(schema.entries.status),
    db.select({ n: count() }).from(schema.entries).where(and(eq(schema.entries.type, type.id), isNotNull(schema.entries.deletedAt))),
  ])
  const compteurs = Object.fromEntries(parStatut.map((r) => [r.status, r.n]))
  compteurs[''] = parStatut.filter((r) => r.status !== 'archived').reduce((s, r) => s + r.n, 0)
  compteurs.corbeille = corbeille[0]?.n ?? 0
  const n = total[0]?.n ?? 0
  const vignettes = await mediaMap(items.map((e) => e.vignette))
  const accueil = type.id === 'page' ? await getHomePageId() : null

  return {
    type: serializableType(type), statut, q, page, valeurFiltre, pages: Math.max(1, Math.ceil(n / PAR_PAGE)), compteurs,
    items: items.map((e) => {
      const m = vignettes[e.vignette]
      return {
        ...e, modifiable: canEdit(user, e), accueil: e.id === accueil,
        vignette: m ? { keyThumb: m.keyThumb, focalX: m.focalX, focalY: m.focalY } : null,
        // Modifier en un clic une fiche en ligne est réservé à ceux qui peuvent publier.
        rapide: canEdit(user, e) && (!e.data || can(user, 'content.publish')),
      }
    }),
    droits: { creer: can(user, 'content.create'), publier: can(user, 'content.publish'), supprimer: can(user, 'content.delete') },
    // Pages : aucune page d'accueil choisie → le site affiche celle du modèle.
    accueilModele: type.id === 'page' && !accueil,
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
  if (intent === 'create_home' && type.id === 'page') {
    const entry = await createEntry(request, user, type.id, { modele: homePage() })
    throw redirect(`${type.admin}/${entry.id}`)
  }

  if (intent === 'quick') {
    const r = await setQuickField(request, user, String(form.get('id')), String(form.get('field')), String(form.get('value')))
    return r.error ? data(r, { status: 400 }) : r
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

/** Liste déroulante qui enregistre immédiatement (ex. situation d'un chien). */
function ChoixRapide({ item, field }) {
  const fetcher = useFetcher()
  const toast = useToast()
  useEffect(() => {
    if (fetcher.state !== 'idle' || !fetcher.data) return
    if (fetcher.data.ok) toast(fetcher.data.ok)
    if (fetcher.data.error) toast(fetcher.data.error, 'erreur')
  }, [fetcher.state, fetcher.data, toast])
  const valeur = fetcher.formData?.get('value') ?? item.valeur
  return (
    <fetcher.Form method="post">
      <input type="hidden" name="intent" value="quick" />
      <input type="hidden" name="id" value={item.id} />
      <input type="hidden" name="field" value={field.name} />
      <label className="sr-only" htmlFor={`rapide-${item.id}`}>{field.label} de {item.title || 'Sans titre'}</label>
      <select id={`rapide-${item.id}`} name="value" value={valeur ?? ''} disabled={fetcher.state !== 'idle'}
        onChange={(e) => fetcher.submit(e.currentTarget.form)}
        className="min-h-11 rounded-lg border-2 border-bordure bg-white px-2 font-semibold">
        {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </fetcher.Form>
  )
}

export default function Contenus({ loaderData, actionData }) {
  const { type, statut, q, page, pages, compteurs, items, droits, valeurFiltre } = loaderData
  const [params] = useSearchParams()
  const [coches, setCoches] = useState(/** @type {string[]} */ ([]))
  const busy = useNavigation().state === 'submitting'
  useActionToast(actionData)
  useEffect(() => { if (actionData?.ok) setCoches([]) }, [actionData])
  const lien = (changes) => { const s = new URLSearchParams(params); for (const [k, v] of Object.entries(changes)) v ? s.set(k, v) : s.delete(k); return `?${s}` }
  const corbeille = statut === 'corbeille'
  const basculer = (id) => setCoches((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const listField = type.listField ? type.fields.find((f) => f.name === type.listField) : null
  const rapide = listField && type.quickFields?.includes(listField.name)
  const libelle = (v) => listField?.options?.find((o) => o.value === v)?.label ?? ''

  return (
    <>
      <PageHeader title={type.label}>
        {droits.creer && (
          <Form method="post"><Button name="intent" value="create">+ {type.nouveau}</Button></Form>
        )}
      </PageHeader>

      {loaderData.accueilModele && droits.creer && (
        <div className="mb-6">
          <Alert type="info">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p>Le site affiche pour l’instant la page d’accueil du modèle. Pour changer ses textes et ses photos, créez-la ici, modifiez-la, publiez-la puis choisissez « En faire la page d’accueil ».</p>
              <Form method="post"><Button name="intent" value="create_home" variant="secondaire">Créer la page d’accueil à partir du modèle</Button></Form>
            </div>
          </Alert>
        </div>
      )}

      <Onglets label="Filtrer par statut de publication" items={FILTRES.map(([v, l]) => ({
        to: lien({ statut: v, page: '' }), actif: statut === v,
        label: <>{l} <span className="font-semibold opacity-75">({compteurs[v] ?? 0})</span></>,
      }))} />

      <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-3">
        <Form method="get" className="flex flex-wrap items-end gap-3">
          {statut && <input type="hidden" name="statut" value={statut} />}
          {listField && (
            <label className="flex flex-col gap-1.5 font-bold">{listField.label}
              <select name="f" defaultValue={valeurFiltre} className="min-h-12 rounded-xl border-2 border-bordure bg-white px-3 font-normal">
                <option value="">Toutes</option>
                {listField.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          )}
          <label className="flex flex-col gap-1.5 font-bold">Rechercher un {type.id === 'chien' ? 'nom' : 'titre'}
            <input type="search" name="q" defaultValue={q} className="min-h-12 w-72 max-w-full rounded-xl border-2 border-bordure bg-white px-4 font-normal" />
          </label>
          <Button type="submit" variant="secondaire">Filtrer</Button>
        </Form>
      </div>

      {actionData?.error && <div className="mb-5"><Alert type="erreur">{actionData.error}</Alert></div>}

      {items.length === 0 ? (
        <Card><p className="text-discret">{q || valeurFiltre ? 'Aucun résultat.' : corbeille ? 'La corbeille est vide.' : 'Aucun contenu ici pour le moment.'}</p></Card>
      ) : (
        <>
          {/* Formulaire des actions groupées (les cases à cocher y sont rattachées par form="selection"). */}
          <Form id="selection" method="post" onSubmit={(e) => {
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
          </Form>

          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[820px] text-left">
              <thead className="border-b border-bordure bg-fond text-sm text-discret">
                <tr>
                  <th className="w-12 px-4 py-3"><span className="sr-only">Sélection</span></th>
                  <th className="px-4 py-3">{type.id === 'chien' ? 'Nom' : 'Titre'}</th>
                  {listField && <th className="px-4 py-3">{listField.label}</th>}
                  <th className="px-4 py-3">Publication</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-bordure">
                {items.map((e) => (
                  <tr key={e.id} className={coches.includes(e.id) ? 'bg-ciel/50' : ''}>
                    <td className="px-4 py-3">
                      <input type="checkbox" form="selection" name="ids" value={e.id} checked={coches.includes(e.id)} onChange={() => basculer(e.id)}
                        aria-label={`Sélectionner ${e.title || 'Sans titre'}`} className="size-5 accent-bleu" />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {type.thumbField && (e.vignette
                          ? <img src={mediaUrl(e.vignette.keyThumb)} alt="" className="size-14 flex-none rounded-lg object-cover" style={{ objectPosition: focalPosition(e.vignette) }} />
                          : <span className="size-14 flex-none rounded-lg bg-fond" aria-hidden="true" />)}
                        <div className="min-w-0">
                          {e.modifiable && !corbeille
                            ? <Link to={`${type.admin}/${e.id}`} className="font-bold text-marine underline underline-offset-4">{e.title || 'Sans titre'}</Link>
                            : <span className="font-bold">{e.title || 'Sans titre'}</span>}
                          {e.accueil && <span className="ml-2 rounded-full bg-succes-fond px-2.5 py-0.5 text-sm font-bold text-succes">Page d’accueil</span>}
                          {!!e.draft && !!e.data && <span className="block text-sm font-semibold text-alerte">modifications non publiées</span>}
                          <span className="block text-sm text-discret">par {e.authorName ?? '—'}</span>
                        </div>
                      </div>
                    </td>
                    {listField && (
                      <td className="px-4 py-3">
                        {rapide && e.rapide && !corbeille ? <ChoixRapide item={e} field={listField} /> : <span className="font-semibold">{libelle(e.valeur)}</span>}
                      </td>
                    )}
                    <td className="px-4 py-3"><EntryStatus entry={e} /></td>
                    <td className="px-4 py-3 text-sm">
                      {e.status === 'scheduled' ? <>Prévu le {formatDate(e.publishAt)}</>
                        : e.publishedAt ? <>En ligne depuis le {formatDate(e.publishedAt, false)}</>
                        : <>Modifié le {formatDate(e.updatedAt)}</>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {e.modifiable && !corbeille && (
                        <Link to={`${type.admin}/${e.id}`} className="inline-flex min-h-11 items-center rounded-full border-2 border-marine px-4 font-bold whitespace-nowrap text-marine no-underline hover:bg-ciel">
                          Modifier<span className="sr-only"> {e.title || 'Sans titre'}</span>
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      {corbeille && <p className="mt-4 text-sm text-discret">Les contenus restent 30 jours dans la corbeille, puis sont supprimés automatiquement.</p>}
      {statut === 'archived' && <p className="mt-4 text-sm text-discret">Les contenus archivés ne sont plus dans les listes du site, mais leur page reste accessible.</p>}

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
