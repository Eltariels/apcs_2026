import { Link, useLocation, useNavigation } from 'react-router'

/** Paramètres d'adresse comparables (« ?b=2&a=1 » = « ?a=1&b=2 »). */
function cle(search) {
  const p = new URLSearchParams(search)
  p.sort()
  return p.toString()
}

/**
 * Onglets (filtres d'une liste, rubriques d'un écran).
 * - l'onglet cliqué s'allume tout de suite, sans attendre la réponse du serveur ;
 * - tous les onglets ont la même taille (rien ne bouge au clic) ;
 * - la page ne remonte pas en haut quand on change d'onglet.
 *
 * @param {{ label: string, items: { to: string, label: any, actif: boolean, extra?: any }[] }} props
 */
export function Onglets({ label, items }) {
  const navigation = useNavigation()
  const location = useLocation()
  const cible = navigation.state === 'loading' && navigation.location?.pathname === location.pathname
    ? cle(navigation.location.search)
    : null
  const enCours = (to) => cible !== null && cle(to.startsWith('?') ? to : '') === cible

  return (
    <nav aria-label={label} className="mb-5 flex flex-wrap gap-2">
      {items.map((it) => {
        const allume = cible !== null ? enCours(it.to) : it.actif
        return (
          <Link key={it.to} to={it.to} preventScrollReset aria-current={it.actif ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-4 py-2 font-bold no-underline transition-colors ${
              allume ? 'border-marine bg-marine text-white' : 'border-bordure bg-white text-marine hover:border-marine'}`}>
            {it.label}
            {it.extra}
          </Link>
        )
      })}
    </nav>
  )
}
