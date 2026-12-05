import { Form, Link, useSearchParams } from 'react-router'
import { and, count, desc, isNotNull, isNull, like, lt, or } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { deleteObjects } from '~/lib/media.server.js'
import { can } from '~/lib/permissions.js'
import { formatSize, mediaUrl } from '~/lib/format.js'
import { MediaUploader } from '~/components/MediaUploader.jsx'
import { Alert, Button, Card, PageHeader } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Médiathèque · APCS' }]

const PAR_PAGE = 48
/** Les images restent 30 jours dans la corbeille avant suppression définitive possible en masse. */
const CORBEILLE_JOURS = 30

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
  const [items, total, dansCorbeille] = await Promise.all([
    db.select().from(schema.media).where(and(...conds)).orderBy(desc(schema.media.createdAt))
      .limit(PAR_PAGE).offset((page - 1) * PAR_PAGE).all(),
    db.select({ n: count() }).from(schema.media).where(and(...conds)).get(),
    db.select({ n: count() }).from(schema.media).where(isNotNull(schema.media.deletedAt)).get(),
  ])
  return {
    items, corbeille, q, page,
    total: total?.n ?? 0,
    pages: Math.max(1, Math.ceil((total?.n ?? 0) / PAR_PAGE)),
    dansCorbeille: dansCorbeille?.n ?? 0,
    peutEnvoyer: can(user, 'media.upload'),
    peutSupprimer: can(user, 'media.delete'),
  }
}

// Vider la corbeille : supprime définitivement les images qui y sont depuis plus de 30 jours.
export async function action({ request, context }) {
  const user = currentUser(context)
  if (!can(user, 'media.delete')) throw new Response('Permission refusée.', { status: 403 })
  assertSameOrigin(request)
  const db = getDb()
  const limite = Date.now() - CORBEILLE_JOURS * 86400000
  const anciens = await db.select().from(schema.media)
    .where(and(isNotNull(schema.media.deletedAt), lt(schema.media.deletedAt, limite))).all()
  if (!anciens.length) return { ok: `Aucune image dans la corbeille depuis plus de ${CORBEILLE_JOURS} jours.` }
  await deleteObjects(anciens.flatMap((m) => [m.keyLarge, m.keyThumb]))
  await db.delete(schema.media).where(and(isNotNull(schema.media.deletedAt), lt(schema.media.deletedAt, limite)))
  await logActivity(request, {
    user, action: 'media.purge', entityType: 'media',
    summary: `${user.name} a vidé la corbeille (${anciens.length} image${anciens.length > 1 ? 's' : ''} supprimée${anciens.length > 1 ? 's' : ''} définitivement)`,
    details: { images: anciens.map((m) => m.title || m.originalName) },
  })
  return { ok: `${anciens.length} image${anciens.length > 1 ? 's' : ''} supprimée${anciens.length > 1 ? 's' : ''} définitivement.` }
}

export default function Medias({ loaderData, actionData }) {
  const { items, corbeille, q, page, pages, total, dansCorbeille, peutEnvoyer, peutSupprimer } = loaderData
  const [params] = useSearchParams()
  const lienPage = (n) => { const s = new URLSearchParams(params); s.set('page', String(n)); return `?${s}` }

  return (
    <>
      <PageHeader
        title={corbeille ? 'Corbeille' : 'Médiathèque'}
        description={corbeille
          ? 'Les images supprimées. Elles peuvent être restaurées.'
          : `${total} image${total > 1 ? 's' : ''}`}
      >
        {corbeille
          ? <Link to="/admin/medias" className="font-bold text-bleu underline underline-offset-4">← Retour à la médiathèque</Link>
          : <Link to="?corbeille=1" className="font-bold text-bleu underline underline-offset-4">Corbeille ({dansCorbeille})</Link>}
      </PageHeader>

      {actionData?.ok && <div className="mb-6"><Alert type="succes">{actionData.ok}</Alert></div>}

      {!corbeille && peutEnvoyer && <div className="mb-8"><MediaUploader /></div>}

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <Form method="get" className="flex flex-wrap items-end gap-3">
          {corbeille && <input type="hidden" name="corbeille" value="1" />}
          <label className="flex flex-col gap-1.5 font-bold">Rechercher
            <input type="search" name="q" defaultValue={q} placeholder="Titre, texte alternatif, nom du fichier"
              className="min-h-12 w-80 max-w-full rounded-xl border-2 border-bordure bg-white px-4 font-normal" />
          </label>
          <Button type="submit" variant="secondaire">Rechercher</Button>
        </Form>
        {corbeille && peutSupprimer && total > 0 && (
          <Form method="post" onSubmit={(e) => { if (!confirm('Supprimer définitivement les images de plus de 30 jours ?')) e.preventDefault() }}>
            <Button variant="danger">Vider (plus de 30 jours)</Button>
          </Form>
        )}
      </div>

      {items.length === 0 ? (
        <Card><p className="text-discret">{q ? 'Aucune image ne correspond à cette recherche.' : corbeille ? 'La corbeille est vide.' : 'Aucune image pour le moment.'}</p></Card>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((m) => (
            <li key={m.id}>
              <Link to={`/admin/medias/${m.id}`} className="group block overflow-hidden rounded-2xl border border-bordure bg-white no-underline hover:border-bleu">
                <div className="aspect-square bg-fond">
                  <img src={mediaUrl(m.keyThumb)} alt="" loading="lazy" className="size-full object-cover" />
                </div>
                <div className="p-3">
                  <p className="truncate font-bold text-encre group-hover:text-bleu">{m.title || m.originalName}</p>
                  <p className="text-sm text-discret">{m.width}×{m.height} · {formatSize(m.size)}</p>
                  {!m.alt && !corbeille && <p className="mt-1 text-sm font-semibold text-alerte">Texte alternatif manquant</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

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
