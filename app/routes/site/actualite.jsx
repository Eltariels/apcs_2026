import { notFoundOrRedirect } from '~/lib/redirects.server.js'
import { getLiveBySlug, listLive, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { ArticleCard, ArticleView, resume } from '~/components/site/Article.jsx'
import { CONTENEUR, EnteteSection } from '~/components/site/ui.jsx'
import { metaTags, siteFromMatches } from '~/lib/seo.js'

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request, params }) {
  const entry = await getLiveBySlug('article', params.slug)
  if (!entry) return notFoundOrRedirect(request)
  const article = entry.data
  // Trois autres articles récents, pour continuer la lecture.
  const autres = (await listLive({ type: 'article', parPage: 4 })).items.filter((i) => i.id !== entry.id).slice(0, 3)
  const medias = await mediaMap([article.cover, article.seoImage, ...autres.map((i) => i.data?.cover)])
  const url = new URL(request.url)
  return {
    article,
    autres,
    medias,
    date: entry.publishedAt ?? entry.publishAt,
    archive: entry.status === 'archived',
    url: url.origin + url.pathname.replace(/\.data$/, ''),
  }
}

/** Balises pour Google et le partage sur Facebook. */
export const meta = ({ loaderData: d, matches }) => {
  if (!d) return [{ title: 'Article introuvable' }]
  const a = d.article
  return metaTags({
    titre: a.seoTitle || a.title, description: a.seoDescription || resume(a, 155),
    image: d.medias[a.seoImage] ?? d.medias[a.cover], url: d.url, type: 'article', site: siteFromMatches(matches),
  })
}

export default function Actualite({ loaderData: d }) {
  return (
    <>
      <ArticleView article={d.article} medias={d.medias} date={d.date} archive={d.archive} />
      {d.autres.length > 0 && (
        <section className="bg-pale">
          <div className={`${CONTENEUR} flex flex-col gap-8 py-12 tab:py-16 ordi:py-[88px]`}>
            <EnteteSection surtitre="Le journal" titre="À lire aussi." lien={{ href: '/actualites', label: 'Tout le journal' }} />
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6">
              {d.autres.map((i) => <ArticleCard key={i.id} article={i.data} media={d.medias[i.data?.cover]} date={i.date} href={`/actualites/${i.slug}`} />)}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
