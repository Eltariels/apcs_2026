import { data } from 'react-router'
import { eq } from 'drizzle-orm'
import { currentUser, requireUserMiddleware } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { canEdit } from '~/lib/content.server.js'
import { mediaMap } from '~/lib/public.server.js'
import { getSiteChrome } from '~/lib/settings.server.js'
import { pageData } from '~/lib/pages.server.js'
import { getContentType, serializableType } from '~/content/types.js'
import { SiteLayout } from '~/components/site/SiteLayout.jsx'
import { ArticleView } from '~/components/site/Article.jsx'
import { DogView } from '~/components/site/Dog.jsx'
import { PageView } from '~/components/site/Blocks.jsx'

// Aperçu d'un contenu tel qu'il apparaîtra sur le site (version de travail).

export const middleware = [requireUserMiddleware]
export const meta = () => [{ title: 'Aperçu · APCS' }, { name: 'robots', content: 'noindex' }]

export async function loader({ params, context }) {
  const user = currentUser(context)
  const entry = await getDb().select().from(schema.entries).where(eq(schema.entries.id, params.id)).get()
  if (!entry) throw data('Contenu introuvable.', { status: 404 })
  if (!canEdit(user, entry)) throw data('Accès refusé.', { status: 403 })
  const type = getContentType(entry.type)
  const contenu = entry.draft ?? entry.data
  return {
    type: serializableType(type), id: entry.id, contenu,
    medias: await mediaMap([contenu.cover, ...(contenu.gallery ?? [])]),
    date: entry.publishedAt ?? entry.publishAt ?? Date.now(),
    enLigne: !!entry.data, aDesModifs: !!entry.draft && !!entry.data,
    chrome: await getSiteChrome(),
    blocs: type.id === 'page' ? (await pageData(entry, contenu)).data : null,
  }
}

export default function Apercu({ loaderData: d }) {
  return (
    <>
      <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-3 bg-[#F5B83D] px-5 py-3 font-bold text-marine">
        <span>
          Aperçu — {d.enLigne ? (d.aDesModifs ? 'ces modifications ne sont pas encore en ligne' : 'version en ligne') : 'ce contenu n’est pas encore en ligne'}
        </span>
        <a href={`${d.type.admin}/${d.id}`} className="rounded-full bg-marine px-5 py-2.5 text-white no-underline">← Retour à l’édition</a>
      </div>
      <SiteLayout chrome={d.chrome}>
        {d.type.id === 'chien' ? <DogView dog={d.contenu} medias={d.medias} />
          : d.type.id === 'page' ? <PageView page={d.contenu} data={d.blocs} />
          : <ArticleView article={d.contenu} medias={d.medias} date={d.date} />}
      </SiteLayout>
    </>
  )
}
