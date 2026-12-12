import { isRouteErrorResponse, Outlet, useRouteError, useRouteLoaderData } from 'react-router'
import { getSiteChrome } from '~/lib/chrome.server.js'
import { SiteLayout } from '~/components/site/SiteLayout.jsx'
import { Bouton, IconeTelephone } from '~/components/site/ui.jsx'
import { telHref } from '~/content/fields.js'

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
  const tel = chrome?.site?.phone1
  const contenu = (
    <section className="bg-ciel">
      <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-center gap-x-16 gap-y-8 px-6 py-16 ordi:py-24">
        <p className="m-0 font-serif text-[110px] leading-none text-bleu italic tab:text-[160px]" aria-hidden="true">{introuvable ? '404' : 'Oups'}</p>
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-5">
          <p className="m-0 text-[16px] font-extrabold tracking-[0.14em] text-bleu uppercase">{introuvable ? 'Page introuvable' : 'Une erreur est survenue'}</p>
          <h1 className="m-0 text-[40px] leading-[1.12] font-extrabold text-marine tab:text-[52px]">
            {introuvable ? 'Cette page n’existe pas, ou elle a déménagé.' : 'La page n’a pas pu s’afficher.'}
          </h1>
          <p className="m-0 text-[20px]">
            {introuvable
              ? 'Pas d’inquiétude : les liens ci-dessous vous ramènent en terrain connu.'
              : 'Le problème a été enregistré. Réessayez dans un instant.'}
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <Bouton href="/">Revenir à l’accueil</Bouton>
            <Bouton href="/adopter" variante="contour">Voir les chiens à l’adoption</Bouton>
          </div>
          {tel && (
            <p className="m-0 flex flex-wrap items-center gap-x-3 text-[19px]">
              <IconeTelephone className="text-bleu" />Besoin d’aide ? Appelez-nous au
              <a href={telHref(tel)} className="font-extrabold whitespace-nowrap no-underline">{tel}</a>
            </p>
          )}
        </div>
      </div>
    </section>
  )
  return chrome ? <SiteLayout chrome={chrome}>{contenu}</SiteLayout> : <div className="site">{contenu}</div>
}
