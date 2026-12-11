import { data } from 'react-router'
import { getLiveBySlug, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { SiteLayout } from '~/components/site/SiteLayout.jsx'
import { DogView, dogInfos } from '~/components/site/Dog.jsx'
import { mediaUrl } from '~/lib/format.js'

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request, params }) {
  const entry = await getLiveBySlug('chien', params.slug)
  if (!entry) throw data('Ce chien est introuvable.', { status: 404 })
  const dog = entry.data
  const medias = await mediaMap([dog.cover, dog.seoImage, ...(dog.gallery ?? [])])
  const url = new URL(request.url)
  return { dog, medias, url: url.origin + url.pathname.replace(/\.data$/, '') }
}

/** Balises pour Google et le partage sur Facebook (une fiche bien partagée = une adoption de plus). */
export const meta = ({ loaderData: d }) => {
  if (!d) return [{ title: 'Chien introuvable · APCS' }]
  const c = d.dog
  const image = d.medias[c.seoImage] ?? d.medias[c.cover]
  const titre = c.seoTitle || `${c.title} – ${c.dogStatus === 'adopte' ? 'adopté' : 'à l’adoption'}`
  const description = c.seoDescription || [dogInfos(c), c.character].filter(Boolean).join('. ').slice(0, 160)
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

export default function Chien({ loaderData: d }) {
  return (
    <SiteLayout>
      <DogView dog={d.dog} medias={d.medias} />
    </SiteLayout>
  )
}
