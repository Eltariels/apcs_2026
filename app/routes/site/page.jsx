import { redirect } from 'react-router'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { getHomePageId } from '~/lib/settings.server.js'
import { getPageBySlug, pageData } from '~/lib/pages.server.js'
import { metaTags, siteFromMatches } from '~/lib/seo.js'
import { notFoundOrRedirect } from '~/lib/redirects.server.js'
import { PageView } from '~/components/site/Blocks.jsx'

// Une page du site, à son adresse : /qui-sommes-nous, /faire-un-don…

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request, params }) {
  const entry = await getPageBySlug(params.slug)
  if (!entry) return notFoundOrRedirect(request)
  // La page d'accueil n'a qu'une adresse : « / ».
  if (entry.id === (await getHomePageId())) throw redirect('/', 301)
  const url = new URL(request.url)
  return { ...(await pageData(entry)), url: url.origin + url.pathname.replace(/\.data$/, '') }
}

export const meta = ({ loaderData: d, matches }) => {
  if (!d) return [{ title: 'Page introuvable' }]
  return metaTags({
    titre: d.page.seoTitle || d.page.title, description: d.page.seoDescription || d.page.intro,
    image: d.image, url: d.url, site: siteFromMatches(matches),
  })
}

export default function Page({ loaderData: d }) {
  return <PageView page={d.page} data={d.data} />
}
