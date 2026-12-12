import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { getHomePage, pageData } from '~/lib/pages.server.js'
import { metaTags, siteFromMatches } from '~/lib/seo.js'
import { homePage } from '~/content/modele.js'
import { PageView } from '~/components/site/Blocks.jsx'

// Page d'accueil : la page choisie dans « Pages » (bouton « En faire la page d'accueil »).
// Tant qu'aucune n'est choisie, c'est la page d'accueil du modèle « Horizon bleu »,
// remplie avec les vrais chiens, les vraies actualités et les coordonnées des Réglages.

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request }) {
  const entry = await getHomePage()
  const url = new URL(request.url)
  return { ...(await pageData(entry, entry ? entry.data : homePage())), url: url.origin + '/' }
}

export const meta = ({ loaderData: d, matches }) => {
  const site = siteFromMatches(matches)
  return metaTags({ titre: d?.page?.seoTitle || '', description: d?.page?.seoDescription || d?.page?.intro, image: d?.image, url: d?.url ?? '/', site })
}

export default function Accueil({ loaderData: d }) {
  return <PageView page={d.page} data={d.data} />
}
