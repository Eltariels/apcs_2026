import { Link } from 'react-router'
import { listDogs, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { DOG_STATUS_A_ADOPTER } from '~/content/dogs.js'
import { DogCard } from '~/components/site/Dog.jsx'
import { siteFromMatches } from '~/lib/seo.js'

// Trois pages publiques sur le même modèle, selon la situation des chiens.
const PAGES = {
  '/adopter': {
    titre: 'Ils attendent une famille',
    intro: 'Tous nos chiens à l’adoption. Les urgences (S.O.S) sont en premier.',
    situations: DOG_STATUS_A_ADOPTER, tri: 'urgence', filtres: true,
    vide: 'Aucun chien à l’adoption pour le moment. Revenez bientôt !',
  },
  '/nos-adoptes': {
    titre: 'Nos adoptés',
    intro: 'Ils ont trouvé leur famille. Merci à tous les adoptants !',
    situations: ['adopte'], tri: 'adoption', filtres: false,
    vide: 'Aucun chien pour le moment.',
  },
  '/ils-nous-ont-quittes': {
    titre: 'Ils nous ont quittés',
    intro: 'En souvenir de nos protégés partis trop tôt.',
    situations: ['disparu'], tri: 'recent', filtres: false,
    vide: 'Aucun chien pour le moment.',
  },
}

export const headers = () => PUBLIC_CACHE_HEADERS

export const meta = ({ loaderData, matches }) => [
  { title: `${loaderData?.page.titre ?? 'Chiens'} · ${siteFromMatches(matches)?.siteName ?? 'APCS'}` },
  { name: 'description', content: loaderData?.page.intro ?? '' },
]

export async function loader({ request }) {
  const url = new URL(request.url)
  const chemin = url.pathname.replace(/\.data$/, '').replace(/\/$/, '')
  const page = PAGES[chemin] ?? PAGES['/adopter']
  const race = page.filtres ? url.searchParams.get('race') : null
  const sexe = page.filtres ? url.searchParams.get('sexe') : null
  const numero = Math.max(1, Number(url.searchParams.get('page')) || 1)
  const { items, total, pages } = await listDogs({ situations: page.situations, tri: page.tri, race, sexe, page: numero })
  const medias = await mediaMap(items.map((i) => i.data?.cover))
  return { page, chemin, items, total, pages, numero, race, sexe, medias }
}

const RACES = [['', 'Toutes les races'], ['colley', 'Colleys'], ['shetland', 'Shetlands'], ['autre', 'Autres']]
const SEXES = [['', 'Mâles et femelles'], ['male', 'Mâles'], ['femelle', 'Femelles']]

export default function Chiens({ loaderData: d }) {
  const lien = (changes) => {
    const s = new URLSearchParams()
    const v = { race: d.race ?? '', sexe: d.sexe ?? '', page: '', ...changes }
    for (const [k, val] of Object.entries(v)) if (val) s.set(k, val)
    return `?${s}`
  }
  const pastille = (actif) => `min-h-12 rounded-full px-5 py-3 text-lg font-bold no-underline ${actif ? 'bg-marine text-white' : 'border-2 border-bordure text-marine'}`
  return (
    <>
      <div className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="text-4xl font-extrabold text-marine md:text-5xl">{d.page.titre}</h1>
        <p className="mt-3 text-xl">{d.page.intro}</p>

        {d.page.filtres && (
          <div className="mt-6 flex flex-col gap-3">
            <nav aria-label="Filtrer par race" className="flex flex-wrap gap-2">
              {RACES.map(([v, l]) => <Link key={v} to={lien({ race: v })} aria-current={(d.race ?? '') === v ? 'page' : undefined} className={pastille((d.race ?? '') === v)}>{l}</Link>)}
            </nav>
            <nav aria-label="Filtrer par sexe" className="flex flex-wrap gap-2">
              {SEXES.map(([v, l]) => <Link key={v} to={lien({ sexe: v })} aria-current={(d.sexe ?? '') === v ? 'page' : undefined} className={pastille((d.sexe ?? '') === v)}>{l}</Link>)}
            </nav>
          </div>
        )}

        <p className="mt-6 text-lg text-discret" aria-live="polite">{d.total} chien{d.total > 1 ? 's' : ''}</p>

        {d.items.length === 0
          ? <p className="mt-6 text-xl">{d.race || d.sexe ? 'Aucun chien ne correspond à ces critères.' : d.page.vide}</p>
          : (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {d.items.map((i) => <DogCard key={i.id} dog={i.data} media={d.medias[i.data?.cover]} href={`/chiens/${i.slug}`} />)}
            </div>
          )}

        {d.pages > 1 && (
          <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-6 text-lg">
            {d.numero > 1 && <Link to={lien({ page: String(d.numero - 1) })} className="font-bold text-bleu underline underline-offset-4">← Page précédente</Link>}
            <span>Page {d.numero} sur {d.pages}</span>
            {d.numero < d.pages && <Link to={lien({ page: String(d.numero + 1) })} className="font-bold text-bleu underline underline-offset-4">Page suivante →</Link>}
          </nav>
        )}
      </div>
    </>
  )
}
