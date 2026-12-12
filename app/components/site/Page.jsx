import { Link } from 'react-router'
import { CONTENEUR, IconeDroite, IconeGauche, IconePatte, Surtitre, TITRE_PAGE } from './ui.jsx'

// Éléments communs aux pages intérieures du site public (maquette « Horizon bleu ») :
// fil d'Ariane, en-tête de page, filtres en pastilles, pagination.

/**
 * « Accueil › Le journal › Titre » : aide à savoir où l'on est et à revenir en arrière.
 * @param {{ etapes?: { href: string, label: string }[], actuelle: string }} p
 */
export function FilAriane({ etapes = [], actuelle }) {
  return (
    <nav aria-label="Vous êtes ici" className="text-[17px]">
      <ol className="m-0 flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0">
        {[{ href: '/', label: 'Accueil' }, ...etapes].map((e) => (
          <li key={e.href} className="flex items-center gap-2">
            <a href={e.href} className="font-semibold underline underline-offset-4">{e.label}</a>
            <span aria-hidden="true" className="text-bleu">›</span>
          </li>
        ))}
        <li aria-current="page" className="max-w-full truncate font-semibold">{actuelle}</li>
      </ol>
    </nav>
  )
}

/**
 * En-tête des pages intérieures : bande bleu ciel, titre, introduction, patte décorative.
 * @param {{ titre: string, surtitre?: string, intro?: string, etapes?: { href: string, label: string }[], fil?: string, enfants?: any, cache?: boolean }} p
 * fil : nom court de la page dans le fil d'Ariane (par défaut, le titre).
 * cache : titre lu par les lecteurs d'écran mais invisible (page qui commence par sa propre bannière).
 */
export function EntetePage({ titre, surtitre, intro, etapes, fil, enfants, cache = false }) {
  if (cache) return <h1 className="sr-only">{titre}</h1>
  return (
    <header className="relative overflow-hidden bg-ciel">
      <IconePatte taille={230} epaisseur={0.5} className="pointer-events-none absolute top-1/2 right-[4%] -translate-y-1/2 text-bleu opacity-[0.14] max-ordi:hidden" />
      <div className={`${CONTENEUR} relative flex flex-col gap-5 pt-8 pb-12 tab:pb-14 ordi:pb-[72px]`}>
        <FilAriane etapes={etapes} actuelle={fil || titre} />
        <div className="flex max-w-[900px] flex-col gap-4 pt-2 tab:pt-4">
          <Surtitre>{surtitre}</Surtitre>
          <h1 className={`${TITRE_PAGE} text-marine`}>{titre}</h1>
          {intro && <p className="m-0 max-w-[760px] text-[20px] whitespace-pre-line tab:text-[22px]">{intro}</p>}
          {enfants}
        </div>
      </div>
    </header>
  )
}

/** Pastille de filtre (« Toutes », « Colleys »…), allumée quand elle est choisie. */
export function PastilleFiltre({ to, actif, children }) {
  return (
    <Link to={to} preventScrollReset aria-current={actif ? 'page' : undefined}
      className={`inline-flex min-h-[52px] items-center rounded-full border-2 px-5 py-2.5 text-[18px] leading-tight font-bold no-underline ${
        actif ? 'border-marine bg-marine text-white hover:text-white' : 'border-marine/25 bg-white text-marine hover:border-marine hover:text-marine'}`}>
      {children}
    </Link>
  )
}

/** Navigation entre les pages d'une liste, avec de gros boutons. */
export function Pagination({ page, pages, lien, precedent = 'Page précédente', suivant = 'Page suivante' }) {
  if (pages <= 1) return null
  const bouton = 'inline-flex min-h-[60px] items-center gap-3 rounded-full border-2 border-marine bg-white px-7 text-[19px] font-bold text-marine no-underline hover:bg-ciel hover:text-marine max-tab:w-full max-tab:justify-center'
  return (
    <nav aria-label="Pagination" className="mt-12 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
      {page > 1 && <Link to={lien(page - 1)} className={bouton}><IconeGauche />{precedent}</Link>}
      <span className="text-[19px] font-semibold max-tab:order-first max-tab:w-full max-tab:text-center">Page {page} sur {pages}</span>
      {page < pages && <Link to={lien(page + 1)} className={bouton}>{suivant}<IconeDroite /></Link>}
    </nav>
  )
}
