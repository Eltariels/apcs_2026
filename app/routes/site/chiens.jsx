import { listDogs, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { DOG_STATUS_A_ADOPTER } from '~/content/dogs.js'
import { telHref } from '~/content/fields.js'
import { DogCard } from '~/components/site/Dog.jsx'
import { EntetePage, Pagination, PastilleFiltre } from '~/components/site/Page.jsx'
import { elision, useSite } from '~/components/site/SiteLayout.jsx'
import { Bouton, CONTENEUR, EnteteSection, IconeTelephone } from '~/components/site/ui.jsx'
import { siteFromMatches } from '~/lib/seo.js'

// Quatre pages publiques sur le même modèle, selon la situation des chiens.
const PAGES = {
  '/adopter': {
    surtitre: 'Adopter', titre: 'Ils attendent une famille',
    intro: 'Tous nos chiens à l’adoption, les urgences (S.O.S) en premier. Un chien vous touche ? Appelez-nous pour le rencontrer.',
    situations: DOG_STATUS_A_ADOPTER, tri: 'urgence', filtres: true, etapes: true,
    vide: 'Aucun chien à l’adoption pour le moment. Revenez bientôt !',
  },
  '/panier-retraite': {
    surtitre: 'Panier retraite', titre: 'Une retraite douce pour nos seniors',
    intro: 'Ces chiens âgés ne demandent qu’un panier, de la tendresse et une vie calme. Ils ont encore tant d’amour à donner.',
    situations: ['retraite'], tri: 'urgence', filtres: false, etapes: true,
    vide: 'Aucun chien au panier retraite pour le moment.',
  },
  '/nos-adoptes': {
    surtitre: 'Rencontrer', titre: 'Nos adoptés',
    intro: 'Ils ont trouvé leur famille. Merci à tous les adoptants et à nos familles d’accueil !',
    situations: ['adopte'], tri: 'adoption', filtres: false, etapes: false,
    vide: 'Aucun chien pour le moment.',
  },
  '/ils-nous-ont-quittes': {
    surtitre: 'En souvenir', titre: 'Ils nous ont quittés',
    intro: 'En souvenir de nos protégés partis trop tôt. Ils restent dans nos cœurs.',
    situations: ['disparu'], tri: 'recent', filtres: false, etapes: false,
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

/** « Comment se passe une adoption ? » en trois étapes. */
function Etapes() {
  const { site } = useSite()
  const etapes = [
    ['Vous nous appelez', 'Parlez-nous de vous, de votre foyer et du chien qui vous a touché.'],
    ['Vous le rencontrez', 'Nous organisons une rencontre avec le chien et sa famille d’accueil.'],
    ['Une nouvelle vie commence', 'Nous restons à vos côtés après l’adoption, pour toutes vos questions.'],
  ]
  return (
    <section className="bg-pale">
      <div className={`${CONTENEUR} flex flex-col gap-9 py-12 tab:py-16 ordi:py-[88px]`}>
        <EnteteSection surtitre={`Adopter avec ${elision(site.siteName)}`} titre="Une adoption, ça se prépare." />
        <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6 p-0 tab:max-ordi:[&>:last-child:nth-child(odd)]:col-span-full">
          {etapes.map(([t, x], i) => (
            <li key={t} className={`flex flex-col gap-3 rounded-[22px] p-[26px] tab:p-9 ${i === 0 ? 'bg-marine text-white' : 'bg-white'}`}>
              <span className={`font-serif text-[56px] leading-none italic ${i === 0 ? '' : 'text-bleu'}`} aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3 className={`m-0 text-[28px] leading-tight font-extrabold ${i === 0 ? '' : 'text-marine'}`}><span className="sr-only">Étape {i + 1} : </span>{t}</h3>
              <p className="m-0">{x}</p>
            </li>
          ))}
        </ol>
        {site.phone1 && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
            <Bouton href={telHref(site.phone1)} fleche={false} icone={<IconeTelephone />}>Appeler le {site.phone1}</Bouton>
            {site.hours && <p className="m-0 max-w-[520px] text-[18px]">{site.hours}</p>}
          </div>
        )}
      </div>
    </section>
  )
}

export default function Chiens({ loaderData: d }) {
  const { site } = useSite()
  const lien = (changes) => {
    const s = new URLSearchParams()
    const v = { race: d.race ?? '', sexe: d.sexe ?? '', page: '', ...changes }
    for (const [k, val] of Object.entries(v)) if (val) s.set(k, val)
    return `?${s}`
  }
  const filtre = Boolean(d.race || d.sexe)
  return (
    <>
      <EntetePage surtitre={d.page.surtitre} titre={d.page.titre} intro={d.page.intro} fil={d.page.surtitre === 'Adopter' ? 'Adopter' : undefined} />

      <section className={`${CONTENEUR} py-10 tab:py-14 ordi:py-16`}>
        {d.page.filtres && (
          <div className="mb-8 flex flex-col gap-4 rounded-3xl border-2 border-voile p-[22px] tab:p-7">
            <h2 className="m-0 text-[22px] font-extrabold text-marine">Affiner la recherche</h2>
            <nav aria-label="Filtrer par race" className="flex flex-wrap gap-2.5">
              {RACES.map(([v, l]) => <PastilleFiltre key={v} to={lien({ race: v })} actif={(d.race ?? '') === v}>{l}</PastilleFiltre>)}
            </nav>
            <nav aria-label="Filtrer par sexe" className="flex flex-wrap gap-2.5">
              {SEXES.map(([v, l]) => <PastilleFiltre key={v} to={lien({ sexe: v })} actif={(d.sexe ?? '') === v}>{l}</PastilleFiltre>)}
            </nav>
          </div>
        )}

        <p className="m-0 mb-6 text-[19px] font-semibold" aria-live="polite">
          {d.total === 0 ? '' : `${d.total} chien${d.total > 1 ? 's' : ''}${filtre ? ' correspondent à votre recherche' : ''}`}
        </p>

        {d.items.length === 0 ? (
          <div className="flex flex-col items-start gap-5 rounded-3xl bg-ciel p-[26px] tab:p-10">
            <p className="m-0 text-[22px] font-bold text-marine">{filtre ? 'Aucun chien ne correspond à ces critères.' : d.page.vide}</p>
            {filtre
              ? <Bouton href={d.chemin} variante="contour">Voir tous les chiens</Bouton>
              : site.phone1 && <p className="m-0">Une question ? Appelez-nous au <a href={telHref(site.phone1)} className="font-extrabold whitespace-nowrap">{site.phone1}</a>.</p>}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6">
            {d.items.map((i) => <DogCard key={i.id} dog={i.data} media={d.medias[i.data?.cover]} href={`/chiens/${i.slug}`} niveau={2} bordure />)}
          </div>
        )}

        <Pagination page={d.numero} pages={d.pages} lien={(n) => lien({ page: n > 1 ? String(n) : '' })} />
      </section>

      {d.page.etapes && <Etapes />}
    </>
  )
}
