import { listLive, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { ARTICLE_CATEGORIES } from '~/content/types.js'
import { ArticleCard, ArticleFeature } from '~/components/site/Article.jsx'
import { EntetePage, Pagination, PastilleFiltre } from '~/components/site/Page.jsx'
import { CONTENEUR, IconeRetour, LienFleche } from '~/components/site/ui.jsx'
import { siteFromMatches } from '~/lib/seo.js'
import { elision, useSite } from '~/components/site/SiteLayout.jsx'

// Le journal (liste des actualités), ou ses archives selon la route.

export const headers = () => PUBLIC_CACHE_HEADERS

export const meta = ({ loaderData, matches }) => [
  { title: `${loaderData?.archives ? 'Archives du journal' : 'Le journal'} · ${siteFromMatches(matches)?.siteName ?? 'APCS'}` },
  { name: 'description', content: 'Les nouvelles de l’APCS : vie de l’association, conseils, nouvelles des chiens adoptés.' },
]

export async function loader({ request }) {
  const url = new URL(request.url)
  const archives = url.pathname.startsWith('/actualites/archives')
  const page = Math.max(1, Number(url.searchParams.get('page')) || 1)
  const cat = url.searchParams.get('categorie')
  const categorie = ARTICLE_CATEGORIES.some((c) => c.value === cat) ? cat : null
  const { items, total, pages } = await listLive({ type: 'article', archives, page, categorie })
  const medias = await mediaMap(items.map((i) => i.data?.cover))
  return { items, total, pages, page, categorie, archives, medias }
}

export default function Actualites({ loaderData }) {
  const { items, pages, page, categorie, archives, medias } = loaderData
  const { site } = useSite()
  const q = (changes) => {
    const s = new URLSearchParams()
    const c = 'categorie' in changes ? changes.categorie : categorie
    if (c) s.set('categorie', c)
    if (changes.page && changes.page > 1) s.set('page', String(changes.page))
    return `?${s}`
  }
  // En première page du journal, le dernier article est mis en avant (comme sur l'accueil).
  const avant = !archives && page === 1 ? items[0] : null
  const liste = avant ? items.slice(1) : items
  const href = (i) => `/actualites/${i.slug}`
  return (
    <>
      <EntetePage
        surtitre={archives ? 'Le journal' : `Le journal de ${elision(site.siteName)}`}
        fil={archives ? 'Archives' : 'Le journal'}
        titre={archives ? 'Les archives du journal' : 'Des nouvelles, et de belles histoires.'}
        intro={archives
          ? 'Les anciens articles, gardés en souvenir. Certaines informations peuvent ne plus être d’actualité.'
          : 'La vie de l’association, des conseils, et des nouvelles de nos protégés.'}
        etapes={archives ? [{ href: '/actualites', label: 'Le journal' }] : []} />

      <section className="bg-pale">
        <div className={`${CONTENEUR} py-10 tab:py-14 ordi:py-16`}>
          {!archives && (
            <nav aria-label="Catégories" className="mb-8 flex flex-wrap gap-2.5">
              <PastilleFiltre to={q({ categorie: null })} actif={!categorie}>Tout le journal</PastilleFiltre>
              {ARTICLE_CATEGORIES.map((c) => <PastilleFiltre key={c.value} to={q({ categorie: c.value })} actif={categorie === c.value}>{c.label}</PastilleFiltre>)}
            </nav>
          )}
          {items.length === 0 ? (
            <p className="m-0 rounded-3xl bg-white p-[26px] text-[22px] font-bold text-marine tab:p-10">
              {categorie ? 'Aucun article dans cette catégorie pour le moment.' : 'Aucun article pour le moment.'}
            </p>
          ) : (
            <div className="flex flex-col gap-6">
              {avant && <div className="flex"><ArticleFeature article={avant.data} media={medias[avant.data?.cover]} date={avant.date} href={href(avant)} niveau={2} /></div>}
              {liste.length > 0 && (
                <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6">
                  {liste.map((i) => <ArticleCard key={i.id} article={i.data} media={medias[i.data?.cover]} date={i.date} href={href(i)} niveau={2} />)}
                </div>
              )}
            </div>
          )}
          <Pagination page={page} pages={pages} lien={(n) => q({ page: n })} precedent="Plus récents" suivant="Plus anciens" />
          <p className="m-0 mt-12">
            {archives
              ? <a href="/actualites" className="inline-flex items-center gap-3 py-2 text-[19px] font-extrabold underline underline-offset-[5px]"><IconeRetour />Les articles récents</a>
              : <LienFleche href="/actualites/archives">Voir les archives du journal</LienFleche>}
          </p>
        </div>
      </section>
    </>
  )
}
