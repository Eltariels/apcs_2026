// Briques de la maquette « Horizon bleu » (site public) : icônes, boutons, titres, sections.
// Toutes les tailles viennent de la maquette (maquette_proto/accueil-horizon-bleu.html) :
//   ≤ 600 px : téléphone · 601-900 px : tablette (préfixe tab:) · ≥ 901 px : ordinateur (préfixe ordi:).

/* ── Icônes (traits, comme la maquette) ─────────────────────────────────── */

const trait = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' }

/** @param {{ taille?: number, epaisseur?: number, className?: string, children: any }} p */
function Svg({ taille = 22, epaisseur = 2, className = '', children }) {
  return (
    <svg width={taille} height={taille} viewBox="0 0 24 24" {...trait} strokeWidth={epaisseur} aria-hidden="true" className={`shrink-0 ${className}`}>
      {children}
    </svg>
  )
}

export const IconePatte = (p) => (
  <Svg epaisseur={1.6} {...p}>
    <ellipse cx="5.5" cy="10" rx="2" ry="2.6" /><ellipse cx="9.5" cy="5.5" rx="2" ry="2.6" />
    <ellipse cx="14.5" cy="5.5" rx="2" ry="2.6" /><ellipse cx="18.5" cy="10" rx="2" ry="2.6" />
    <path d="M12 11.5c-3 0-6 4-6 6.5 0 1.8 1.4 2.5 3 2.5 1.2 0 2-.6 3-.6s1.8.6 3 .6c1.6 0 3-.7 3-2.5 0-2.5-3-6.5-6-6.5z" />
  </Svg>
)
export const IconeTelephone = (p) => <Svg {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" /></Svg>
export const IconeFleche = (p) => <Svg epaisseur={2.2} {...p}><path d="M5 12h14M13 6l6 6-6 6" /></Svg>
export const IconeRetour = (p) => <Svg epaisseur={2.2} {...p}><path d="M19 12H5M11 6l-6 6 6 6" /></Svg>
export const IconeCoeur = (p) => <Svg {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></Svg>
export const IconeMaison = (p) => <Svg {...p}><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></Svg>
export const IconeCoche = (p) => <Svg epaisseur={2.2} {...p}><path d="M4 12l5 5L20 6" /></Svg>
export const IconePersonnes = (p) => (
  <Svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M3 20c.8-3.5 3.2-5 6-5s5.2 1.5 6 5" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.5c2.6 0 4.4 1.4 5 4.5" /></Svg>
)
export const IconeMail = (p) => <Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></Svg>
export const IconeMenu = (p) => <Svg epaisseur={2.2} {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>
export const IconeFermer = (p) => <Svg epaisseur={2.2} {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>
export const IconeLieu = (p) => <Svg {...p}><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></Svg>
export const IconeCalendrier = (p) => <Svg {...p}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></Svg>
export const IconeHorloge = (p) => <Svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Svg>
export const IconeLettre = (p) => <Svg {...p}><path d="M4 6h16v12H4z" /><path d="M8 10h8M8 14h5" /></Svg>
export const IconePlus = (p) => <Svg epaisseur={2.2} {...p}><path d="M12 5v14M5 12h14" /></Svg>
export const IconeGauche = (p) => <Svg epaisseur={2.4} {...p}><path d="M15 5l-7 7 7 7" /></Svg>
export const IconeDroite = (p) => <Svg epaisseur={2.4} {...p}><path d="M9 5l7 7-7 7" /></Svg>
export const IconeLecture = (p) => <Svg {...p}><path d="M8 5v14l11-7z" /></Svg>

/** Icônes au choix dans les blocs (bandeau des engagements, cartes « Agir ensemble »). */
export const ICONES = {
  patte: IconePatte, coeur: IconeCoeur, maison: IconeMaison, coche: IconeCoche, personnes: IconePersonnes,
  telephone: IconeTelephone, mail: IconeMail, calendrier: IconeCalendrier, lieu: IconeLieu,
}

/** @param {{ nom?: string } & Record<string, any>} p */
export function Icone({ nom, ...p }) {
  const C = ICONES[nom] ?? IconePatte
  return <C {...p} />
}

/* ── Mise en page ────────────────────────────────────────────────────────── */

/** Largeur de la maquette : 1240 px, marges de 24 px. */
export const CONTENEUR = 'mx-auto w-full max-w-[1240px] px-6'

/** Fonds de section de la maquette. */
export const FONDS = {
  blanc: 'bg-white',
  ciel: 'bg-ciel',
  pale: 'bg-pale',
  marine: 'bg-marine text-white',
  bleu: 'bg-bleu text-white',
}

/** Espacement vertical des grandes sections (88 px, 64 px sur tablette, 48 px sur téléphone). */
export const ESPACE_SECTION = 'py-12 tab:py-16 ordi:py-[88px]'

/**
 * Une grande bande de la page, sur toute la largeur.
 * @param {{ fond?: string, id?: string, className?: string, interieur?: string, children: any, as?: any, colle?: boolean }} p
 * colle : la section précédente a le même fond → pas de double espace.
 */
export function Section({ fond = 'blanc', id, className = '', interieur = '', children, as: Tag = 'section', colle = false, ...reste }) {
  return (
    <Tag id={id} className={`${FONDS[fond] ?? FONDS.blanc} ${className}`} {...reste}>
      <div className={`${CONTENEUR} ${ESPACE_SECTION} ${colle ? '!pt-0' : ''} ${interieur}`}>{children}</div>
    </Tag>
  )
}

/* ── Textes ──────────────────────────────────────────────────────────────── */

/** Petit texte en capitales au-dessus des titres (« L'ASSOCIATION »). */
export function Surtitre({ children, clair = false, className = '', as: Tag = 'p' }) {
  if (!children) return null
  return <Tag className={`m-0 text-[16px] leading-[1.5] font-extrabold tracking-[0.14em] uppercase ${clair ? 'text-white' : 'text-bleu'} ${className}`}>{children}</Tag>
}

/** Taille des titres de section (46 px ; 31 px sur téléphone). */
export const TITRE_SECTION = 'm-0 text-[31px] leading-[1.2] font-extrabold tab:text-[46px] tab:leading-[1.12]'

/** Titre de page (h1 des pages intérieures). */
export const TITRE_PAGE = 'm-0 text-[40px] leading-[1.12] font-extrabold tracking-[-0.01em] tab:text-[56px] tab:leading-[1.08]'

/** Titre de section, avec retour à la ligne là où l'auteur l'a mis. */
export function TitreSection({ children, niveau = 2, clair = false, className = '', id }) {
  const Tag = `h${niveau}`
  if (!children) return null
  return <Tag id={id} className={`${TITRE_SECTION} ${clair ? 'text-white' : 'text-marine'} whitespace-pre-line ${className}`}>{children}</Tag>
}

/**
 * En-tête de section : surtitre + titre à gauche, lien « Voir tout » à droite.
 * @param {{ surtitre?: string, titre?: string, lien?: { href: string, label: string } | null, niveau?: number, clair?: boolean, id?: string }} p
 */
export function EnteteSection({ surtitre, titre, lien, niveau = 2, clair = false, id }) {
  if (!surtitre && !titre && !lien) return null
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="flex flex-col gap-2.5">
        <Surtitre clair={clair}>{surtitre}</Surtitre>
        <TitreSection niveau={niveau} clair={clair} id={id}>{titre}</TitreSection>
      </div>
      {lien?.href && <LienFleche href={lien.href} clair={clair}>{lien.label}</LienFleche>}
    </div>
  )
}

/* ── Liens et boutons ────────────────────────────────────────────────────── */

const BOUTONS = {
  bleu: 'bg-bleu text-white hover:bg-marine hover:text-white',
  blanc: 'bg-white text-marine hover:bg-ciel hover:text-marine',
  contour: 'border-2 border-marine bg-white text-marine hover:bg-ciel hover:text-marine',
  contourClair: 'border-2 border-white text-white hover:bg-white/10 hover:text-white',
}

/**
 * Gros bouton arrondi de la maquette (60 px de haut ; toute la largeur sur téléphone).
 * @param {{ href: string, variante?: keyof BOUTONS, grand?: boolean, fleche?: boolean, icone?: any, className?: string, children: any }} p
 */
export function Bouton({ href, variante = 'bleu', grand = false, fleche = true, icone = null, className = '', children, ...reste }) {
  const contour = variante === 'contour' || variante === 'contourClair'
  const taille = grand
    ? `min-h-16 text-[20px] font-extrabold ${contour ? 'px-[34px] py-[18px]' : 'px-9 py-5'}`
    : `min-h-[60px] text-[19px] font-bold ${contour ? 'px-[30px] py-4' : 'px-8 py-[18px]'}`
  return (
    <a href={href} className={`inline-flex items-center justify-center gap-3 rounded-full leading-tight no-underline transition-colors max-tab:w-full ${taille} ${BOUTONS[variante]} ${className}`} {...reste}>
      {icone}
      <span>{children}</span>
      {fleche && <IconeFleche />}
    </a>
  )
}

/** Lien souligné avec flèche (« Découvrir notre association → »). */
export function LienFleche({ href, children, clair = false, className = '', etire = false }) {
  return (
    <a href={href} className={`inline-flex items-center gap-3 py-2 text-[19px] leading-snug font-extrabold underline underline-offset-[5px] ${
      etire ? 'w-full justify-between' : 'self-start'} ${clair ? 'text-white hover:text-white/85' : ''} ${className}`}>
      <span>{children}</span>
      <IconeFleche />
    </a>
  )
}

/** Pastille (badge) posée sur une photo. */
export function Pastille({ children, ton = 'blanc', className = '' }) {
  const tons = {
    blanc: 'bg-white text-marine',
    urgent: 'bg-danger text-white',
    reserve: 'bg-[#FFF1C7] text-[#6B4A00]',
    succes: 'bg-succes text-white',
    marine: 'bg-marine text-white',
  }
  return <span className={`inline-block rounded-full px-4 py-2 text-[16px] leading-tight font-extrabold ${tons[ton] ?? tons.blanc} ${className}`}>{children}</span>
}

