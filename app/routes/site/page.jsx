import { redirect } from 'react-router'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { getHomePageId } from '~/lib/settings.server.js'
import { getPageBySlug, pageData } from '~/lib/pages.server.js'
import { metaTags, siteFromMatches } from '~/lib/seo.js'
import { notFoundOrRedirect } from '~/lib/redirects.server.js'
import { PageView } from '~/components/site/Blocks.jsx'
import { PAGES_PAR_DEFAUT, PageParDefaut } from '~/components/site/PagesFixes.jsx'

// Une page du site, à son adresse : /qui-sommes-nous, /faire-un-don…

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request, params }) {
  const url = new URL(request.url)
  const adresse = url.origin + url.pathname.replace(/\.data$/, '')
  const entry = await getPageBySlug(params.slug)
  if (!entry) {
    // Contact et Faire un don : page toute prête tant que l'association n'en a pas créé une.
    if (PAGES_PAR_DEFAUT[params.slug]) return { defaut: params.slug, url: adresse }
    return notFoundOrRedirect(request)
  }
  // La page d'accueil n'a qu'une adresse : « / ».
  if (entry.id === (await getHomePageId())) throw redirect('/', 301)
  return { ...(await pageData(entry)), url: adresse }
}

export const meta = ({ loaderData: d, matches }) => {
  if (!d) return [{ title: 'Page introuvable' }]
  const site = siteFromMatches(matches)
  if (d.defaut) {
    const p = PAGES_PAR_DEFAUT[d.defaut]
    return metaTags({ titre: p.titre, description: p.description, url: d.url, site })
  }
  return metaTags({
    titre: d.page.seoTitle || d.page.title, description: d.page.seoDescription || d.page.intro,
    image: d.image, url: d.url, site,
  })
}

export default function Page({ loaderData: d }) {
  if (d.defaut) return <PageParDefaut slug={d.defaut} />
  return <PageView page={d.page} data={d.data} />
}
