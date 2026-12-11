import { notFoundOrRedirect } from '~/lib/redirects.server.js'
import { getLiveBySlug, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { DogView, dogInfos } from '~/components/site/Dog.jsx'
import { metaTags, siteFromMatches } from '~/lib/seo.js'

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request, params }) {
  const entry = await getLiveBySlug('chien', params.slug)
  if (!entry) return notFoundOrRedirect(request)
  const dog = entry.data
  const medias = await mediaMap([dog.cover, dog.seoImage, ...(dog.gallery ?? [])])
  const url = new URL(request.url)
  return { dog, medias, url: url.origin + url.pathname.replace(/\.data$/, '') }
}

/** Balises pour Google et le partage sur Facebook (une fiche bien partagée = une adoption de plus). */
export const meta = ({ loaderData: d, matches }) => {
  if (!d) return [{ title: 'Chien introuvable' }]
  const c = d.dog
  return metaTags({
    titre: c.seoTitle || `${c.title} – ${c.dogStatus === 'adopte' ? 'adopté' : 'à l’adoption'}`,
    description: c.seoDescription || [dogInfos(c), c.character].filter(Boolean).join('. '),
    image: d.medias[c.seoImage] ?? d.medias[c.cover], url: d.url, type: 'article', site: siteFromMatches(matches),
  })
}

export default function Chien({ loaderData: d }) {
  return (
    <>
      <DogView dog={d.dog} medias={d.medias} />
    </>
  )
}
