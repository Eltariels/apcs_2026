import { useEffect, useState } from 'react'
import { data, Form, Link, useNavigation, useSearchParams } from 'react-router'
import { and, count, desc, inArray, isNotNull, isNull, like, lt, or } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { deleteObjects, mediaKeys } from '~/lib/media.server.js'
import { can } from '~/lib/permissions.js'
import { focalPosition, formatSize, mediaUrl } from '~/lib/format.js'
import { MediaUploader } from '~/components/MediaUploader.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { Alert, Button, Card, PageHeader } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Médiathèque · APCS' }]

const PAR_PAGE = 48

export async function loader({ request, context }) {
  const user = currentUser(context)
  const p = new URL(request.url).searchParams
  const corbeille = p.get('corbeille') === '1'
  const q = (p.get('q') ?? '').trim()
  const page = Math.max(1, Number(p.get('page')) || 1)

  const conds = [corbeille ? isNotNull(schema.media.deletedAt) : isNull(schema.media.deletedAt)]
  if (q) {
    const motif = `%${q.replace(/[%_]/g, '')}%`
    conds.push(or(like(schema.media.title, motif), like(schema.media.alt, motif), like(schema.media.originalName, motif)))
  }
  const db = getDb()
  // Les trois requêtes partent en un seul aller-retour vers D1.
  const [items, total, dansCorbeille] = await db.batch([
    db.select().from(schema.media).where(and(...conds)).orderBy(desc(schema.media.createdAt))
      .limit(PAR_PAGE).offset((page - 1) * PAR_PAGE),
    db.select({ n: count() }).from(schema.media).where(and(...conds)),
    db.select({ n: count() }).from(schema.media).where(isNotNull(schema.media.deletedAt)),
  ])
  const n = total[0]?.n ?? 0
  return {
    items, corbeille, q, page,
    total: n,
    pages: Math.max(1, Math.ceil(n / PAR_PAGE)),
    dansCorbeille: dansCorbeille[0]?.n ?? 0,
    peutEnvoyer: can(user, 'media.upload'),
    peutSupprimer: can(user, 'media.delete'),
  }
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`

// Actions groupées sur les images cochées.
export async function action({ request, context }) {
  const user = currentUser(context)
  if (!can(user, 'media.delete')) throw new Response('Permission refusée.', { status: 403 })
  assertSameOrigin(request)
  const form = await request.formData()
  const intent = form.get('intent')
  const ids = form.getAll('ids').map(String).slice(0, 200)
  if (!ids.length) return data({ error: 'Cochez au moins une image.' }, { status: 400 })

  const db = getDb()
  const cibles = await db.select().from(schema.media).where(inArray(schema.media.id, ids)).all()
  if (!cibles.length) return data({ error: 'Images introuvables.' }, { status: 404 })
  const noms = cibles.map((m) => m.title || m.originalName)

  if (intent === 'trash') {
    await db.update(schema.media).set({ deletedAt: Date.now() }).where(inArray(schema.media.id, ids))
    await logActivity(request, { user, action: 'media.trash', entityType: 'media', summary: `${user.name} a mis ${pluriel(cibles.length, 'image')} à la corbeille`, details: { images: noms } })
    return { ok: `${pluriel(cibles.length, 'image')} mise${cibles.length > 1 ? 's' : ''} à la corbeille.` }
  }
  if (intent === 'restore') {
    await db.update(schema.media).set({ deletedAt: null }).where(inArray(schema.media.id, ids))
    await logActivity(request, { user, action: 'media.restore', entityType: 'media', summary: `${user.name} a restauré ${pluriel(cibles.length, 'image')}`, details: { images: noms } })
    return { ok: `${pluriel(cibles.length, 'image')} restaurée${cibles.length > 1 ? 's' : ''}.` }
  }
  if (intent === 'delete') {
    const enCorbeille = cibles.filter((m) => m.deletedAt)
    if (!enCorbeille.length) return data({ error: 'Seules les images de la corbeille peuvent être supprimées définitivement.' }, { status: 400 })
    await deleteObjects(enCorbeille.flatMap(mediaKeys))
    await db.delete(schema.media).where(and(inArray(schema.media.id, enCorbeille.map((m) => m.id)), isNotNull(schema.media.deletedAt)))
    await logActivity(request, { user, action: 'media.delete', entityType: 'media', summary: `${user.name} a supprimé définitivement ${pluriel(enCorbeille.length, 'image')}`, details: { images: enCorbeille.map((m) => m.title || m.originalName) } })
    return { ok: `${pluriel(enCorbeille.length, 'image')} supprimée${enCorbeille.length > 1 ? 's' : ''} définitivement.` }
  }
  return data({ error: 'Action inconnue.' }, { status: 400 })
}

export default function Medias({ loaderData, actionData }) {
  const { items, corbeille, q, page, pages, total, dansCorbeille, peutEnvoyer, peutSupprimer } = loaderData
  const [params] = useSearchParams()
  const [coches, setCoches] = useState(/** @type {string[]} */ ([]))
  const busy = useNavigation().state === 'submitting'
  useActionToast(actionData)
  useEffect(() => { if (actionData?.ok) setCoches([]) }, [actionData])
  const lienPage = (n) => { const s = new URLSearchParams(params); s.set('page', String(n)); return `?${s}` }
  const basculer = (id) => setCoches((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const toutCocher = () => setCoches((c) => (c.length === items.length ? [] : items.map((m) => m.id)))

  return (
    <>
      <PageHeader
        title={corbeille ? 'Corbeille' : 'Médiathèque'}
        description={corbeille ? 'Les images supprimées. Elles peuvent être restaurées.' : pluriel(total, 'image')}
      >
        {corbeille
          ? <Link to="/admin/medias" className="font-bold text-bleu underline underline-offset-4">← Retour à la médiathèque</Link>
          : <Link to="?corbeille=1" className="font-bold text-bleu underline underline-offset-4">Corbeille ({dansCorbeille})</Link>}
      </PageHeader>

      {actionData?.error && <div className="mb-6"><Alert type="erreur">{actionData.error}</Alert></div>}

      {!corbeille && peutEnvoyer && <div className="mb-8"><MediaUploader /></div>}

      <Form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        {corbeille && <input type="hidden" name="corbeille" value="1" />}
        <label className="flex flex-col gap-1.5 font-bold">Rechercher
          <input type="search" name="q" defaultValue={q} placeholder="Titre, texte alternatif, nom du fichier"
            className="min-h-12 w-80 max-w-full rounded-xl border-2 border-bordure bg-white px-4 font-normal" />
        </label>
        <Button type="submit" variant="secondaire">Rechercher</Button>
      </Form>

      {items.length === 0 ? (
        <Card><p className="text-discret">{q ? 'Aucune image ne correspond à cette recherche.' : corbeille ? 'La corbeille est vide.' : 'Aucune image pour le moment.'}</p></Card>
      ) : (
        <Form method="post" onSubmit={(e) => {
          const intent = /** @type {HTMLButtonElement} */ (/** @type {any} */ (e.nativeEvent).submitter)?.value
          if (intent === 'delete' && !confirm(`Supprimer définitivement ${pluriel(coches.length, 'image')} ? Ce n’est pas réversible.`)) e.preventDefault()
        }}>
          {peutSupprimer && (
            <div className="sticky top-0 z-10 mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3">
              <button type="button" onClick={toutCocher} className="min-h-11 rounded-full px-3 font-bold text-bleu underline underline-offset-4">
                {coches.length === items.length ? 'Tout décocher' : 'Tout cocher'}
              </button>
              <span className="text-discret">{coches.length ? `${pluriel(coches.length, 'image')} sélectionnée${coches.length > 1 ? 's' : ''}` : 'Cochez des images pour agir sur plusieurs à la fois.'}</span>
              <div className="ml-auto flex flex-wrap gap-2">
                {corbeille ? (
                  <>
                    <Button name="intent" value="restore" disabled={busy || !coches.length} variant="secondaire" className="min-h-11">Restaurer</Button>
                    <Button name="intent" value="delete" disabled={busy || !coches.length} variant="danger" className="min-h-11">Supprimer définitivement</Button>
                  </>
                ) : (
                  <Button name="intent" value="trash" disabled={busy || !coches.length} variant="danger" className="min-h-11">Mettre à la corbeille</Button>
                )}
              </div>
            </div>
          )}

          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((m) => {
              const coche = coches.includes(m.id)
              return (
                <li key={m.id} className={`relative overflow-hidden rounded-2xl border-2 bg-white ${coche ? 'border-bleu' : 'border-bordure'}`}>
                  {peutSupprimer && (
                    <label className="absolute top-2 left-2 z-10 flex size-11 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow">
                      <span className="sr-only">Sélectionner {m.title || m.originalName}</span>
                      <input type="checkbox" name="ids" value={m.id} checked={coche} onChange={() => basculer(m.id)} className="size-5 accent-bleu" />
                    </label>
                  )}
                  <Link to={`/admin/medias/${m.id}`} className="group block no-underline">
                    <div className="aspect-square bg-fond">
                      <img src={mediaUrl(m.keyThumb)} alt="" loading="lazy" className="size-full object-cover" style={{ objectPosition: focalPosition(m) }} />
                    </div>
                    <div className="p-3">
                      <p className="truncate font-bold text-encre group-hover:text-bleu">{m.title || m.originalName}</p>
                      <p className="text-sm text-discret">{m.width}×{m.height} · {formatSize(m.size)}</p>
                      {!m.alt && !corbeille && <p className="mt-1 text-sm font-semibold text-alerte">Texte alternatif manquant</p>}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Form>
      )}

      {corbeille && <p className="mt-6 text-sm text-discret">Les images restent 30 jours dans la corbeille, puis sont supprimées automatiquement.</p>}

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4">
          {page > 1 && <Link to={lienPage(page - 1)} className="font-bold text-bleu underline underline-offset-4">← Plus récentes</Link>}
          <span>Page {page} sur {pages}</span>
          {page < pages && <Link to={lienPage(page + 1)} className="font-bold text-bleu underline underline-offset-4">Plus anciennes →</Link>}
        </nav>
      )}
    </>
  )
}
