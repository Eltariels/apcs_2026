import { createContext, useContext } from 'react'
import { NavLink } from 'react-router'
import { telHref } from '~/content/fields.js'
import { imageProps } from '~/lib/format.js'
import { getPlugin } from '~/plugins/registry.js'
import { PluginBoundary } from '~/components/PluginBoundary.jsx'

// Mise en page PROVISOIRE du site public.
// Elle sera remplacée par la maquette choisie par l'association ;
// les contenus, les coordonnées et les menus, eux, viennent déjà du CMS.

/** @typedef {{ site: Record<string, any>, menus: Record<string, { label: string, url: string }[]>, logo?: any,
 *   extras?: { actifs: string[], slots: Record<string, { config: any, data: any }> } }} Chrome */

const SiteContext = createContext(/** @type {Chrome | null} */ (null))

/** Réglages et menus du site, utilisables dans n'importe quel composant public. */
export function useSite() {
  const c = useContext(SiteContext)
  if (!c) throw new Error('useSite() doit être utilisé dans <SiteLayout>.')
  return c
}

/** Lien du menu : actif si on est sur la page (ou une sous-page). */
function LienMenu({ item, className }) {
  const interne = item.url.startsWith('/')
  if (!interne) return <a href={item.url} className={className({ isActive: false })}>{item.label}</a>
  return <NavLink to={item.url} end={item.url === '/'} prefetch="intent" className={className}>{item.label}</NavLink>
}

/** Un numéro de téléphone cliquable. */
export function Telephone({ numero, className = '' }) {
  if (!numero) return null
  return <a href={telHref(numero)} className={className}>{numero}</a>
}

/** Ce que les extensions actives ajoutent à un emplacement du site (« avantEntete », « piedDePage »). */
function Emplacement({ extras, nom }) {
  return (extras?.actifs ?? []).map((id) => {
    const Comp = getPlugin(id)?.site?.[nom]
    if (!Comp) return null
    const slot = extras.slots?.[id] ?? { config: {}, data: null }
    return <PluginBoundary key={id} id={id}><Comp config={slot.config} data={slot.data} /></PluginBoundary>
  })
}

/** @param {{ chrome: Chrome, children: any }} props */
export function SiteLayout({ chrome, children }) {
  const { site, menus, logo, extras } = chrome
  return (
    <SiteContext.Provider value={chrome}>
      <div className="flex min-h-screen flex-col bg-white">
        <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-bold">
          Aller au contenu
        </a>
        <Emplacement extras={extras} nom="avantEntete" />
        {/* Bandeau téléphone : le moyen de contact principal, visible en permanence. */}
        <div className="bg-marine text-white">
          <p className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 py-2 text-lg sm:justify-end">
            <span>Une question ? Appelez-nous :</span>
            <Telephone numero={site.phone1} className="font-extrabold text-white underline-offset-4" />
          </p>
        </div>
        <header className="border-b border-bordure">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
            <a href="/" className="text-2xl font-extrabold text-marine no-underline">
              {logo ? <img {...imageProps(logo, '200px')} alt={site.siteName} className="h-14 w-auto" /> : site.siteName}
            </a>
            <nav aria-label="Navigation principale">
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-lg font-semibold">
                {menus.principal.map((item) => (
                  <li key={item.url + item.label}>
                    <LienMenu item={item} className={({ isActive }) => `no-underline hover:text-bleu ${isActive ? 'text-bleu underline decoration-2 underline-offset-8' : 'text-encre'}`} />
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </header>

        <main id="contenu" className="flex-1">{children}</main>

        <Emplacement extras={extras} nom="piedDePage" />
        <footer className="border-t border-bordure bg-fond">
          <div className="mx-auto grid max-w-5xl gap-8 px-5 py-10 md:grid-cols-3">
            <div>
              <p className="text-xl font-extrabold text-marine">{site.siteName}</p>
              {site.siteFullName && <p className="mt-1">{site.siteFullName}</p>}
              {site.tagline && <p className="mt-3 text-discret">{site.tagline}</p>}
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-lg font-bold text-marine">Nous joindre</p>
              {[['phone1', 'phone1Label'], ['phone2', 'phone2Label']].map(([tel, lib]) => site[tel] && (
                <p key={tel}>
                  {site[lib] && <span className="block text-sm text-discret">{site[lib]}</span>}
                  <Telephone numero={site[tel]} className="text-xl font-bold text-bleu" />
                </p>
              ))}
              {site.email && <p><a href={`mailto:${site.email}`} className="font-semibold text-bleu">{site.email}</a></p>}
              {site.hours && <p className="text-discret">{site.hours}</p>}
              {site.address && <p className="whitespace-pre-line">{site.address}</p>}
            </div>
            <div className="flex flex-col gap-2">
              {menus.pied.length > 0 && (
                <nav aria-label="Liens utiles">
                  <ul className="flex flex-col gap-2">
                    {menus.pied.map((item) => <li key={item.url + item.label}><a href={item.url} className="font-semibold text-bleu">{item.label}</a></li>)}
                  </ul>
                </nav>
              )}
              {(site.facebook || site.instagram) && (
                <p className="flex flex-wrap gap-4">
                  {site.facebook && <a href={site.facebook} rel="noopener" className="font-semibold text-bleu">Facebook</a>}
                  {site.instagram && <a href={site.instagram} rel="noopener" className="font-semibold text-bleu">Instagram</a>}
                </p>
              )}
              <p className="mt-2"><a href="/admin" className="text-sm text-discret">Espace bénévoles</a></p>
            </div>
          </div>
          <p className="border-t border-bordure py-4 text-center text-sm text-discret">© {site.siteName} · {site.siteFullName}</p>
        </footer>
      </div>
    </SiteContext.Provider>
  )
}
