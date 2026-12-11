import { Link } from 'react-router'
import { and, desc, eq, isNull, like, ne, or } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { NOUVEAU } from '~/content/workflow.js'
import { getDb, schema } from '~/lib/db.server.js'
import { can } from '~/lib/permissions.js'
import { CONTENT_TYPES } from '~/content/types.js'
import { focalPosition, mediaUrl } from '~/lib/format.js'
import { EntryStatus } from '~/components/EntryStatus.jsx'
import { Card, PageHeader } from '~/components/ui.jsx'

// Recherche globale : contenus, images, comptes.

export const meta = () => [{ title: 'Recherche · APCS' }]

export async function loader({ request, context }) {
  const user = currentUser(context)
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100)
  if (q.length < 2) return { q, contenus: [], images: [], comptes: [] }
  const motif = `%${q.replace(/[%_]/g, '')}%`
  const db = getDb()
  const [contenus, images, comptes] = await db.batch([
    db.select({ id: schema.entries.id, type: schema.entries.type, title: schema.entries.title, status: schema.entries.status, deletedAt: schema.entries.deletedAt })
      .from(schema.entries).where(and(isNull(schema.entries.deletedAt), ne(schema.entries.status, NOUVEAU), or(like(schema.entries.title, motif), like(schema.entries.draft, motif), like(schema.entries.data, motif))))
      .orderBy(desc(schema.entries.updatedAt)).limit(20),
    db.select().from(schema.media).where(and(isNull(schema.media.deletedAt), or(like(schema.media.title, motif), like(schema.media.alt, motif), like(schema.media.originalName, motif))))
      .orderBy(desc(schema.media.createdAt)).limit(12),
    db.select({ id: schema.users.id, name: schema.users.name, email: schema.users.email }).from(schema.users)
      .where(or(like(schema.users.name, motif), like(schema.users.email, motif))).limit(10),
  ])
  return { q, contenus, images, comptes: can(user, 'users.manage') ? comptes : [] }
}

export default function Recherche({ loaderData: { q, contenus, images, comptes } }) {
  const rien = q.length >= 2 && !contenus.length && !images.length && !comptes.length
  return (
    <>
      <PageHeader title="Recherche" description={q ? `Résultats pour « ${q} »` : 'Tapez au moins 2 lettres dans la barre de recherche.'} />
      <form method="get" className="mb-8 flex flex-wrap gap-3" role="search">
        <label htmlFor="q-page" className="sr-only">Rechercher</label>
        <input id="q-page" type="search" name="q" defaultValue={q} placeholder="Ex. : Orton, adoption, Lille…" className="min-h-12 flex-1 rounded-xl border-2 border-bordure bg-white px-4 text-lg" />
        <button type="submit" className="min-h-12 rounded-full bg-bleu px-6 font-bold text-white">Rechercher</button>
      </form>

      {rien && <Card><p className="text-discret">Aucun résultat. Essayez un autre mot.</p></Card>}

      {contenus.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-extrabold text-marine">Contenus</h2>
          <Card className="p-0">
            <ul className="divide-y divide-bordure">
              {contenus.map((c) => {
                const type = CONTENT_TYPES[c.type]
                return (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <Link to={`${type?.admin}/${c.id}`} className="font-bold text-marine underline-offset-4 hover:underline">{c.title || 'Sans titre'}</Link>
                    <span className="flex items-center gap-3 text-sm text-discret">{type?.label}<EntryStatus entry={c} /></span>
                  </li>
                )
              })}
            </ul>
          </Card>
        </section>
      )}

      {images.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-xl font-extrabold text-marine">Images</h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {images.map((m) => (
              <li key={m.id}>
                <Link to={`/admin/medias/${m.id}`} className="block overflow-hidden rounded-xl border border-bordure bg-white no-underline">
                  <img src={mediaUrl(m.keyThumb)} alt="" className="aspect-square w-full object-cover" style={{ objectPosition: focalPosition(m) }} />
                  <span className="block truncate px-2 py-1.5 text-sm font-semibold text-encre">{m.title || m.originalName}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {comptes.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-extrabold text-marine">Comptes</h2>
          <Card className="p-0">
            <ul className="divide-y divide-bordure">
              {comptes.map((u) => (
                <li key={u.id} className="px-5 py-3"><Link to={`/admin/comptes/${u.id}`} className="font-bold text-marine">{u.name}</Link> <span className="text-sm text-discret">{u.email}</span></li>
              ))}
            </ul>
          </Card>
        </section>
      )}
    </>
  )
}
