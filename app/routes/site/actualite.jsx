import { notFoundOrRedirect } from '~/lib/redirects.server.js'
import { getLiveBySlug, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { ArticleView, resume } from '~/components/site/Article.jsx'
import { metaTags, siteFromMatches } from '~/lib/seo.js'

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request, params }) {
  const entry = await getLiveBySlug('article', params.slug)
  if (!entry) return notFoundOrRedirect(request)
  const article = entry.data
  const medias = await mediaMap([article.cover, article.seoImage])
  return {
    article,
    medias,
    date: entry.publishedAt ?? entry.publishAt,
    archive: entry.status === 'archived',
    url: new URL(request.url).origin + new URL(request.url).pathname,
  }
}

/** Balises pour Google et le partage sur Facebook. */
export const meta = ({ loaderData: d, matches }) => {
  if (!d) return [{ title: 'Actualité introuvable' }]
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
    </>
  )
}
