import { isRouteErrorResponse, Outlet, useRouteError, useRouteLoaderData } from 'react-router'
import { getSiteChrome } from '~/lib/settings.server.js'
import { SiteLayout } from '~/components/site/SiteLayout.jsx'

// Mise en page commune à toutes les pages publiques : réglages (téléphones…), menus, logo.

export async function loader() {
  return getSiteChrome()
}

// Les réglages changent rarement : inutile de les recharger à chaque clic dans le site.
export function shouldRevalidate({ formMethod, defaultShouldRevalidate }) {
  return formMethod && formMethod !== 'GET' ? defaultShouldRevalidate : false
}

export default function Site({ loaderData }) {
  return (
    <SiteLayout chrome={loaderData}>
      <Outlet />
    </SiteLayout>
  )
}

/** Page introuvable (ou autre erreur) affichée DANS la mise en page du site. */
export function ErrorBoundary() {
  const error = useRouteError()
  const chrome = useRouteLoaderData('site')
  const introuvable = isRouteErrorResponse(error) && error.status === 404
  const contenu = (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="text-4xl font-extrabold text-marine">{introuvable ? 'Page introuvable' : 'Une erreur est survenue'}</h1>
      <p className="mt-4 text-xl">
        {introuvable
          ? 'Cette page n’existe pas ou a été déplacée.'
          : 'Le problème a été enregistré. Réessayez dans un instant.'}
      </p>
      <ul className="mt-8 flex flex-col gap-3 text-xl">
        <li><a href="/" className="font-bold text-bleu">Revenir à l’accueil</a></li>
        <li><a href="/adopter" className="font-bold text-bleu">Voir les chiens à l’adoption</a></li>
      </ul>
    </div>
  )
  return chrome ? <SiteLayout chrome={chrome}>{contenu}</SiteLayout> : contenu
}
