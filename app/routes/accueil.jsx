import { PUBLIC_CACHE_HEADERS } from '~/lib/cache.server.js'
import { useSite, Telephone } from '~/components/site/SiteLayout.jsx'

// Page d'accueil PROVISOIRE. Le vrai site sera construit une fois le CMS terminé
// et la maquette choisie par l'association.

export const headers = () => PUBLIC_CACHE_HEADERS

export const meta = () => [
  { title: 'APCS – Association pour la Protection des Colleys et des Shetland' },
  { name: 'robots', content: 'noindex' },
]

export default function Accueil() {
  const { site } = useSite()
  return (
    <div className="mx-auto flex max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-bold tracking-widest text-bleu">BIENTÔT</p>
      <h1 className="mt-2 text-4xl font-extrabold text-marine">Le nouveau site de l’{site.siteName} arrive.</h1>
      <p className="mt-4 text-lg">En attendant, vous pouvez nous joindre au <Telephone numero={site.phone1} className="font-bold text-bleu" />.</p>
    </div>
  )
}
