import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { getHomePage, pageData } from '~/lib/pages.server.js'
import { metaTags, siteFromMatches } from '~/lib/seo.js'
import { PageView } from '~/components/site/Blocks.jsx'
import { Telephone, useSite } from '~/components/site/SiteLayout.jsx'

// Page d'accueil : la page choisie dans « Pages » (bouton « En faire la page d'accueil »).
// Tant qu'aucune n'est choisie, une page d'attente s'affiche.

export const headers = () => PUBLIC_CACHE_HEADERS

export async function loader({ request }) {
  const entry = await getHomePage()
  const url = new URL(request.url)
  return entry ? { ...(await pageData(entry)), url: url.origin + '/' } : { page: null, url: url.origin + '/' }
}

export const meta = ({ loaderData: d, matches }) => {
  const site = siteFromMatches(matches)
  if (!d?.page) return [...metaTags({ titre: '', url: d?.url ?? '/', site }), { name: 'robots', content: 'noindex' }]
  return metaTags({ titre: d.page.seoTitle || '', description: d.page.seoDescription || d.page.intro, image: d.image, url: d.url, site })
}

export default function Accueil({ loaderData: d }) {
  if (d.page) return <PageView page={d.page} data={d.data} />
  return <EnAttente />
}

function EnAttente() {
  const { site } = useSite()
  return (
    <div className="mx-auto flex max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-bold tracking-widest text-bleu">BIENTÔT</p>
      <h1 className="mt-2 text-4xl font-extrabold text-marine">Le nouveau site de l’{site.siteName} arrive.</h1>
      <p className="mt-4 text-lg">En attendant, vous pouvez nous joindre au <Telephone numero={site.phone1} className="font-bold text-bleu" />.</p>
    </div>
  )
}
