import { data } from 'react-router'
import { getLiveBySlug, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { SiteLayout } from '~/components/site/SiteLayout.jsx'
import { ArticleView, resume } from '~/components/site/Article.jsx'
import { mediaUrl } from '~/lib/format.js'

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request, params }) {
  const entry = await getLiveBySlug('article', params.slug)
  if (!entry) throw data('Actualité introuvable.', { status: 404 })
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
export const meta = ({ loaderData: d }) => {
  if (!d) return [{ title: 'Actualité introuvable · APCS' }]
  const a = d.article
  const image = d.medias[a.seoImage] ?? d.medias[a.cover]
  const titre = a.seoTitle || a.title
  const description = a.seoDescription || resume(a, 155)
  return [
    { title: `${titre} · APCS` },
    { name: 'description', content: description },
    { property: 'og:type', content: 'article' },
    { property: 'og:title', content: titre },
    { property: 'og:description', content: description },
    { property: 'og:url', content: d.url },
    ...(image ? [{ property: 'og:image', content: new URL(mediaUrl(image.keyLarge), d.url).toString() }] : []),
    { tagName: 'link', rel: 'canonical', href: d.url },
  ]
}

export default function Actualite({ loaderData: d }) {
  return (
    <SiteLayout>
      <ArticleView article={d.article} medias={d.medias} date={d.date} archive={d.archive} />
    </SiteLayout>
  )
}
