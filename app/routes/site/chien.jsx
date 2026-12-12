import { notFoundOrRedirect } from '~/lib/redirects.server.js'
import { getLiveBySlug, listDogs, mediaMap } from '~/lib/public.server.js'
import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { DOG_STATUS_A_ADOPTER } from '~/content/dogs.js'
import { DogCard, DogView, dogInfos } from '~/components/site/Dog.jsx'
import { FilAriane } from '~/components/site/Page.jsx'
import { CONTENEUR, EnteteSection } from '~/components/site/ui.jsx'
import { metaTags, siteFromMatches } from '~/lib/seo.js'

export const headers = () => PUBLIC_CACHE_HEADERS

/** Page de la liste d'où vient le chien (fil d'Ariane). */
const RUBRIQUES = {
  adopte: { href: '/nos-adoptes', label: 'Nos adoptés' },
  disparu: { href: '/ils-nous-ont-quittes', label: 'Ils nous ont quittés' },
  retraite: { href: '/panier-retraite', label: 'Panier retraite' },
}

export async function loader({ request, params }) {
  const entry = await getLiveBySlug('chien', params.slug)
  if (!entry) return notFoundOrRedirect(request)
  const dog = entry.data
  // D'autres chiens à l'adoption, pour continuer la visite.
  const autres = (await listDogs({ situations: DOG_STATUS_A_ADOPTER, tri: 'urgence', parPage: 4 })).items
    .filter((i) => i.id !== entry.id).slice(0, 3)
  const medias = await mediaMap([dog.cover, dog.seoImage, ...(dog.gallery ?? []), ...autres.map((i) => i.data?.cover)])
  const url = new URL(request.url)
  return { dog, autres, medias, url: url.origin + url.pathname.replace(/\.data$/, '') }
}

/** Balises pour Google et le partage sur Facebook (une fiche bien partagée = une adoption de plus). */
export const meta = ({ loaderData: d, matches }) => {
  if (!d) return [{ title: 'Chien introuvable' }]
  const c = d.dog
  const situation = c.dogStatus === 'adopte' ? (c.sex === 'femelle' ? 'adoptée' : 'adopté')
    : c.dogStatus === 'disparu' ? 'en souvenir' : 'à l’adoption'
  return metaTags({
    titre: c.seoTitle || `${c.title} – ${situation}`,
    description: c.seoDescription || [dogInfos(c), c.character].filter(Boolean).join('. '),
    image: d.medias[c.seoImage] ?? d.medias[c.cover], url: d.url, type: 'article', site: siteFromMatches(matches),
  })
}

export default function Chien({ loaderData: d }) {
  const rubrique = RUBRIQUES[d.dog.dogStatus] ?? { href: '/adopter', label: 'Adopter' }
  return (
    <>
      <div className="bg-ciel">
        <div className={`${CONTENEUR} pt-8`}><FilAriane etapes={[rubrique]} actuelle={d.dog.title} /></div>
      </div>
      <DogView dog={d.dog} medias={d.medias} />
      {d.autres.length > 0 && (
        <section className="bg-pale">
          <div className={`${CONTENEUR} flex flex-col gap-8 py-12 tab:py-16 ordi:py-[88px]`}>
            <EnteteSection surtitre="Ils ont besoin de vous" titre="Ils attendent aussi une famille."
              lien={{ href: '/adopter', label: 'Voir tous nos chiens à l’adoption' }} />
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6">
              {d.autres.map((i) => <DogCard key={i.id} dog={i.data} media={d.medias[i.data?.cover]} href={`/chiens/${i.slug}`} />)}
            </div>
          </div>
        </section>
      )}
    </>
  )
}
