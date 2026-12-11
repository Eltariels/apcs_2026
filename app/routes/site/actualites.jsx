import { Link } from 'react-router'
import { listLive, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { ARTICLE_CATEGORIES } from '~/content/types.js'
import { ArticleCard } from '~/components/site/Article.jsx'
import { siteFromMatches } from '~/lib/seo.js'

// Liste des actualités (ou des archives, selon la route).

export const headers = () => PUBLIC_CACHE_HEADERS

export const meta = ({ loaderData, matches }) => [
  { title: `${loaderData?.archives ? 'Archives des actualités' : 'Actualités'} · ${siteFromMatches(matches)?.siteName ?? 'APCS'}` },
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
  const q = (changes) => {
    const s = new URLSearchParams()
    const c = 'categorie' in changes ? changes.categorie : categorie
    if (c) s.set('categorie', c)
    if (changes.page && changes.page > 1) s.set('page', String(changes.page))
    return `?${s}`
  }
  return (
    <>
      <div className="mx-auto max-w-5xl px-5 py-10">
        <h1 className="text-4xl font-extrabold text-marine">{archives ? 'Archives des actualités' : 'Actualités'}</h1>
        {!archives && (
          <nav aria-label="Catégories" className="mt-6 flex flex-wrap gap-2">
            <Link to={q({ categorie: null })} aria-current={!categorie ? 'page' : undefined}
              className={`min-h-11 rounded-full px-4 py-2.5 font-bold no-underline ${!categorie ? 'bg-marine text-white' : 'border-2 border-bordure text-marine'}`}>Toutes</Link>
            {ARTICLE_CATEGORIES.map((c) => (
              <Link key={c.value} to={q({ categorie: c.value })} aria-current={categorie === c.value ? 'page' : undefined}
                className={`min-h-11 rounded-full px-4 py-2.5 font-bold no-underline ${categorie === c.value ? 'bg-marine text-white' : 'border-2 border-bordure text-marine'}`}>{c.label}</Link>
            ))}
          </nav>
        )}
        {items.length === 0
          ? <p className="mt-10 text-lg text-discret">Aucune actualité pour le moment.</p>
          : (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((i) => (
                <ArticleCard key={i.id} article={i.data} media={medias[i.data?.cover]} date={i.date} href={`/actualites/${i.slug}`} />
              ))}
            </div>
          )}
        {pages > 1 && (
          <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-6 text-lg">
            {page > 1 && <Link to={q({ page: page - 1 })} className="font-bold text-bleu underline underline-offset-4">← Plus récentes</Link>}
            <span>Page {page} sur {pages}</span>
            {page < pages && <Link to={q({ page: page + 1 })} className="font-bold text-bleu underline underline-offset-4">Plus anciennes →</Link>}
          </nav>
        )}
        <p className="mt-12">
          {archives
            ? <a href="/actualites" className="font-bold text-bleu underline underline-offset-4">← Actualités récentes</a>
            : <a href="/actualites/archives" className="font-bold text-bleu underline underline-offset-4">Voir les archives</a>}
        </p>
      </div>
    </>
  )
}
