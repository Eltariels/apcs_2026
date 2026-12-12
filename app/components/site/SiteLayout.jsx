import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router'
// Polices hébergées par le site lui-même (pas d'appel à Google : plus rapide et conforme RGPD).
import '@fontsource/playfair-display/latin-500.css'
import '@fontsource/playfair-display/latin-400-italic.css'
import '@fontsource/playfair-display/latin-500-italic.css'
import { telHref } from '~/content/fields.js'
import { imageProps } from '~/lib/format.js'
import { getPlugin } from '~/plugins/registry.js'
import { PluginBoundary } from '~/components/PluginBoundary.jsx'
import { CONTENEUR, IconeFermer, IconeFleche, IconeMenu, IconePatte, IconeTelephone } from './ui.jsx'

// Mise en page du site public : maquette « Horizon bleu ».
// Les textes, coordonnées et menus viennent du CMS (Réglages, Menus).

/** @typedef {{ site: Record<string, any>, menus: Record<string, { label: string, url: string }[]>, logo?: any,
 *   extras?: { actifs: string[], slots: Record<string, { config: any, data: any }> } }} Chrome */

const SiteContext = createContext(/** @type {Chrome | null} */ (null))

/** Réglages et menus du site, utilisables dans n'importe quel composant public. */
export function useSite() {
  const c = useContext(SiteContext)
  if (!c) throw new Error('useSite() doit être utilisé dans <SiteLayout>.')
  return c
}

/** « l’APCS » devant une voyelle, sinon le nom seul (« Appeler l’APCS »). */
export function elision(nom) {
  return /^[aeiouyhâàéèêîôûAEIOUYHÂÀÉÈÊÎÔÛ]/.test(nom ?? '') ? `l’${nom}` : nom
}

/** Un numéro de téléphone cliquable. */
export function Telephone({ numero, className = '', children }) {
  if (!numero) return null
  return <a href={telHref(numero)} className={className}>{children ?? numero}</a>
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

/** Lien d'un menu : « actif » quand on est sur la page (ou une de ses sous-pages). */
function LienMenu({ item, className }) {
  const interne = item.url.startsWith('/') && !item.url.includes('#')
  if (!interne) return <a href={item.url} className={className({ isActive: false })}>{item.label}</a>
  return <NavLink to={item.url} end={item.url === '/'} prefetch="intent" className={className}>{item.label}</NavLink>
}

/** Logo : l'image choisie dans les Réglages, sinon la patte + « APCS » + sous-titre (comme la maquette). */
function Logo({ site, logo }) {
  return (
    <a href="/" className="flex items-center gap-3 text-marine no-underline hover:text-marine">
      {logo ? (
        <img {...imageProps(logo, '240px')} alt={`${site.siteName} – accueil`} className="h-14 w-auto max-w-[240px] object-contain" />
      ) : (
        <>
          <IconePatte taille={38} className="text-bleu" />
          <span className="flex flex-col leading-[1.05]">
            <span className="font-serif text-[36px] font-medium">{site.siteName}<span className="sr-only"> – accueil</span></span>
            {site.siteSubtitle && <span className="text-[13px] font-bold tracking-[0.08em] uppercase">{site.siteSubtitle}</span>}
          </span>
        </>
      )}
    </a>
  )
}

/** En-tête : logo, menu, téléphone, « Faire un don ». Sur tablette et téléphone, un bouton « Menu ». */
function Entete({ site, menus, logo }) {
  const [ouvert, setOuvert] = useState(false)
  const { pathname } = useLocation()
  const bouton = useRef(/** @type {HTMLButtonElement | null} */ (null))
  useEffect(() => setOuvert(false), [pathname])
  // Échap referme le menu et remet le curseur sur le bouton.
  useEffect(() => {
    if (!ouvert) return
    const f = (e) => { if (e.key === 'Escape') { setOuvert(false); bouton.current?.focus() } }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [ouvert])

  const lienDon = '/faire-un-don'
  return (
    <header className="relative z-30 border-b-2 border-ciel bg-white">
      <div className={`${CONTENEUR} flex flex-wrap items-center justify-between gap-x-8 gap-y-4 py-[18px]`}>
        <Logo site={site} logo={logo} />

        <nav aria-label="Navigation principale" className="hidden ordi:block">
          <ul className="m-0 flex list-none flex-wrap items-center gap-x-7 gap-y-1 p-0 text-[18px] font-semibold">
            {menus.principal.map((item) => (
              <li key={item.url + item.label}>
                <LienMenu item={item} className={({ isActive }) =>
                  `block py-2.5 no-underline decoration-2 underline-offset-8 hover:text-bleu ${isActive ? 'text-bleu underline' : 'text-encre'}`} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {site.phone1 && (
            <a href={telHref(site.phone1)} className="flex items-center gap-2.5 text-[20px] font-extrabold whitespace-nowrap text-marine no-underline hover:text-bleu">
              <IconeTelephone /><span><span className="sr-only">Appeler le </span>{site.phone1}</span>
            </a>
          )}
          {/* Entre 901 et 1279 px, la place manque : le menu suffit (« Nous aider »). */}
          <a href={lienDon} className="hidden min-h-14 items-center gap-2.5 rounded-full bg-bleu px-[26px] py-3.5 text-[18px] font-bold text-white no-underline hover:bg-marine hover:text-white xl:inline-flex">
            Faire un don<IconeFleche taille={20} />
          </a>
          <button ref={bouton} type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} aria-controls="menu-site"
            className="inline-flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-full border-2 border-marine bg-white px-5 py-2.5 font-sans text-[18px] font-bold text-marine hover:bg-ciel ordi:hidden">
            {ouvert ? <IconeFermer /> : <IconeMenu />}{ouvert ? 'Fermer' : 'Menu'}
          </button>
        </div>
      </div>

      {/* Menu déroulant (tablette et téléphone) */}
      <div id="menu-site" hidden={!ouvert} className="border-t-2 border-ciel bg-white ordi:hidden">
        <nav aria-label="Menu" className={`${CONTENEUR} pt-2 pb-6`}>
          <ul className="m-0 flex list-none flex-col p-0">
            {menus.principal.map((item) => (
              <li key={item.url + item.label} className="border-b border-ciel">
                <LienMenu item={item} className={({ isActive }) =>
                  `flex min-h-[60px] items-center justify-between gap-4 text-[21px] font-bold no-underline ${isActive ? 'text-bleu' : 'text-marine'}`} />
              </li>
            ))}
          </ul>
          <a href={lienDon} className="mt-5 flex min-h-[60px] items-center justify-center gap-3 rounded-full bg-bleu px-6 text-[19px] font-bold text-white no-underline hover:bg-marine hover:text-white">
            Faire un don<IconeFleche />
          </a>
        </nav>
      </div>
    </header>
  )
}

/** Pied de page : 4 colonnes comme la maquette. */
function PiedDePage({ site, menus }) {
  const colonne = (id, titre) => menus[id]?.length > 0 && (
    <nav aria-labelledby={`pied-${id}`} className="flex flex-col gap-3 text-[18px]">
      <h2 id={`pied-${id}`} className="m-0 text-[19px] font-extrabold">{titre}</h2>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {menus[id].map((item) => (
          <li key={item.url + item.label}><a href={item.url} className="text-white underline underline-offset-4 hover:text-white/80">{item.label}</a></li>
        ))}
      </ul>
    </nav>
  )
  return (
    <footer className="bg-nuit text-white">
      <div className={`${CONTENEUR} flex flex-col gap-10 pt-16 pb-9`}>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-10">
          <div className="flex flex-col gap-3">
            <p className="m-0 font-serif text-[40px] leading-none">{site.siteName}</p>
            {site.siteFullName && <p className="m-0 text-[18px] leading-normal">{site.siteFullName}</p>}
            {site.motto && <p className="m-0 font-serif text-[24px] leading-snug italic">{site.motto}</p>}
          </div>
          {colonne('rencontrer', 'Rencontrer')}
          {colonne('engager', 'S’engager')}
          <div className="flex flex-col gap-3 text-[18px]">
            <h2 className="m-0 text-[19px] font-extrabold">Restons en contact</h2>
            {[site.phone1, site.phone2].filter(Boolean).map((t) => (
              <a key={t} href={telHref(t)} className="text-[20px] font-extrabold text-white no-underline hover:text-white/80">{t}</a>
            ))}
            {site.email && <a href={`mailto:${site.email}`} className="text-white underline underline-offset-4 [overflow-wrap:anywhere] hover:text-white/80">{site.email}</a>}
            {(site.facebook || site.instagram) && (
              <p className="m-0 flex flex-wrap gap-x-5 gap-y-2">
                {site.facebook && <a href={site.facebook} rel="noopener" className="text-white underline underline-offset-4 hover:text-white/80">Facebook</a>}
                {site.instagram && <a href={site.instagram} rel="noopener" className="text-white underline underline-offset-4 hover:text-white/80">Instagram</a>}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-3 border-t border-white/30 pt-6 text-[16px]">
          <p className="m-0">© {new Date().getFullYear()} {site.siteName}{site.footerNote ? ` · ${site.footerNote}` : ''}</p>
          <ul className="m-0 flex list-none flex-wrap gap-x-7 gap-y-2 p-0">
            {(menus.legal ?? []).map((item) => (
              <li key={item.url + item.label}><a href={item.url} className="text-white underline underline-offset-4 hover:text-white/80">{item.label}</a></li>
            ))}
            <li><a href="/admin" className="text-white/75 underline underline-offset-4 hover:text-white">Espace bénévoles</a></li>
          </ul>
        </div>
      </div>
    </footer>
  )
}

/** @param {{ chrome: Chrome, children: any }} props */
export function SiteLayout({ chrome, children }) {
  const { site, menus, logo, extras } = chrome
  return (
    <SiteContext.Provider value={chrome}>
      <div className="site flex min-h-screen flex-col font-sans max-tab:pb-[88px]">
        <a href="#contenu" className="sr-only z-50 rounded-lg bg-white px-5 py-3 font-bold text-marine focus:not-sr-only focus:absolute focus:top-2 focus:left-2">
          Aller au contenu
        </a>
        <Emplacement extras={extras} nom="avantEntete" />
        <Entete site={site} menus={menus} logo={logo} />

        <main id="contenu" tabIndex={-1} className="flex-1 outline-none">{children}</main>

        <Emplacement extras={extras} nom="piedDePage" />
        <PiedDePage site={site} menus={menus} />

        {/* Barre d'appel (téléphone uniquement) : le moyen de contact principal, toujours à portée de pouce. */}
        {site.phone1 && (
          <a href={telHref(site.phone1)}
            className="fixed inset-x-3 bottom-3 z-40 flex min-h-[62px] items-center justify-center gap-3 rounded-full bg-bleu px-4 text-[19px] font-bold text-white no-underline shadow-[0_8px_24px_rgba(0,0,0,0.25)] hover:bg-marine hover:text-white tab:hidden">
            <IconeTelephone taille={24} />Appeler {elision(site.siteName)} · {site.phone1}
          </a>
        )}
      </div>
    </SiteContext.Provider>
  )
}
