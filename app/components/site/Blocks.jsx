import { useState } from 'react'
import { getBlockType, youtubeId } from '~/content/blocks.js'
import { telHref } from '~/content/fields.js'
import { slugify } from '~/content/slug.js'
import { imageProps, mediaUrl } from '~/lib/format.js'
import { RichText } from '~/components/RichText.jsx'
import { PluginBoundary } from '~/components/PluginBoundary.jsx'
import { ArticleCard, ArticleCompact, ArticleFeature } from './Article.jsx'
import { DogCard, DogFeature } from './Dog.jsx'
import { EntetePage } from './Page.jsx'
import { useSite } from './SiteLayout.jsx'
import {
  Bouton, CONTENEUR, EnteteSection, FONDS, Icone, IconeCoeur, IconeLecture, IconeMail, IconePlus, IconeTelephone,
  LienFleche, Surtitre, TITRE_SECTION, TitreSection,
} from './ui.jsx'

// Affichage public des pages en blocs (maquette « Horizon bleu »).
// Deux familles de blocs :
//  - les « sections » (bannière, chiens, journal…) : une bande pleine largeur avec sa couleur de fond ;
//  - les blocs de contenu (titre, texte, image…) : ils se suivent dans une colonne de lecture confortable.

/** @typedef {{ medias: Record<string, any>, vivants: Record<string, any>, pluginsActifs?: string[] }} BlocksData */

const ESPACE = 'py-12 tab:py-16 ordi:py-[88px]'
const ESPACE_96 = 'py-12 tab:py-16 ordi:py-24'
/** Entre 601 et 900 px, le dernier élément seul sur sa ligne prend toute la largeur (comme la maquette). */
const DERNIER_PLEIN = 'tab:max-ordi:[&>:last-child:nth-child(odd)]:col-span-full'
const GRILLE_CARTES = `grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-6 ${DERNIER_PLEIN}`
const GRILLE_LISTE = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6'
const sombre = (fond) => fond === 'marine' || fond === 'bleu'
/** Fond des cartes posées sur une section : elles doivent se détacher du fond. */
const fondCarte = (fond) => (fond === 'ciel' || fond === 'pale' ? 'bg-white' : 'bg-ciel')

/* ── Sections ──────────────────────────────────────────────────────────── */

/** Image du modèle (tant que l'association n'a pas choisi sa photo). */
const MODELES = {
  hero: { src: '/images/modele/horizon-hero-1024.webp', srcSet: '/images/modele/horizon-hero-900.webp 900w, /images/modele/horizon-hero-1024.webp 1024w',
    alt: 'Un shetland au pelage bleu merle dans une prairie de montagne', width: 1024, height: 1024 },
  presentation: { src: '/images/modele/rencontre-1200.webp', srcSet: '/images/modele/rencontre-700.webp 700w, /images/modele/rencontre-1200.webp 1200w',
    alt: 'Une bénévole caresse un colley dans un pré', width: 1200, height: 800 },
}

/** Une image de bloc : celle de la médiathèque, sinon celle du modèle. */
function ImageBloc({ media, modele, sizes, className, eager = false }) {
  const props = media ? imageProps(media, sizes) : { ...MODELES[modele], sizes }
  return <img {...props} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} className={className} />
}

/** Grande bannière (haut de la page d'accueil). */
function Hero({ bloc, media, niveau }) {
  const Titre = `h${niveau}`
  return (
    <section className="bg-ciel">
      <div className="mx-auto flex max-w-[1440px] flex-wrap">
        <div className="flex min-w-0 flex-[1_1_560px] flex-col justify-center gap-[26px] pt-12 pr-6 pb-12 pl-[max(24px,calc((100%-1240px)/2+24px))] tab:pt-[72px] tab:pb-16 ecran:flex-[0_0_760px]">
          <Surtitre>{bloc.surtitre}</Surtitre>
          <Titre className="m-0 text-[40px] leading-[1.12] font-extrabold tracking-[-0.02em] text-marine tab:text-[66px] tab:leading-[1.05]">
            {bloc.title}
            {bloc.titleItalic && <><br /><span className="font-serif font-medium tracking-normal text-bleu italic">{bloc.titleItalic}</span></>}
          </Titre>
          {bloc.text && <p className="m-0 max-w-[560px] text-[20px] tab:text-[22px]">{bloc.text}</p>}
          {(bloc.b1Href || bloc.b2Href) && (
            <div className="flex flex-wrap gap-4">
              {bloc.b1Href && bloc.b1Label && <Bouton href={bloc.b1Href}>{bloc.b1Label}</Bouton>}
              {bloc.b2Href && bloc.b2Label && <Bouton href={bloc.b2Href} variante="contour">{bloc.b2Label}</Bouton>}
            </div>
          )}
          {bloc.note && <p className="m-0 flex items-center gap-3 text-[18px]"><IconeCoeur className="text-bleu" />{bloc.note}</p>}
        </div>
        <div className="relative min-h-[360px] min-w-0 flex-[1_1_520px] overflow-hidden tab:min-h-[640px] ecran:my-12 ecran:mr-[124px] ecran:flex-[1_1_0] ecran:rounded-[28px]">
          <ImageBloc media={media} modele="hero" eager sizes="(min-width: 1500px) 560px, (min-width: 1100px) 50vw, 100vw" className="absolute inset-0 block size-full object-cover" />
          {(bloc.cardTitle || bloc.cardText) && (
            <div className="absolute bottom-6 left-6 max-w-[calc(100%-3rem)] rounded-2xl bg-white px-[26px] py-5 shadow-[0_10px_30px_rgba(11,52,71,0.18)] tab:bottom-8 tab:left-8">
              {bloc.cardTitle && <p className="m-0 font-serif text-[26px] leading-[1.2] text-marine italic tab:text-[28px]">{bloc.cardTitle}</p>}
              {bloc.cardText && <p className="m-0 mt-1.5 text-[15px] leading-normal font-extrabold tracking-[0.08em] text-bleu uppercase">{bloc.cardText}</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

const ICONES_ENGAGEMENTS = ['patte', 'coeur', 'maison', 'coche', 'personnes']

/** Bandeau bleu marine des engagements. */
function Engagements({ bloc }) {
  const items = String(bloc.items ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  if (!items.length) return null
  return (
    <section className="bg-marine text-white" aria-label="Nos engagements">
      {/* 4 engagements : 2 × 2 sur tablette et petit écran, 4 côte à côte au-delà (jamais 3 + 1). */}
      <ul className={`m-0 mx-auto grid max-w-[1240px] list-none gap-x-6 gap-y-[18px] px-6 py-[26px] text-[19px] leading-snug font-bold ${
        items.length === 4 ? 'grid-cols-1 tab:grid-cols-2 xl:grid-cols-4' : `grid-cols-[repeat(auto-fit,minmax(240px,1fr))] ${DERNIER_PLEIN}`}`}>
        {items.map((t, i) => (
          <li key={t + i} className="flex items-center gap-3.5">
            <Icone nom={ICONES_ENGAGEMENTS[i % ICONES_ENGAGEMENTS.length]} taille={26} epaisseur={i === 0 ? 1.8 : 2} />{t}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Photo + étiquette, et à côté surtitre, titre, texte, lien (maquette : « L'association »). */
function Presentation({ bloc, media }) {
  const clair = sombre(bloc.fond)
  return (
    <section className={FONDS[bloc.fond] ?? FONDS.blanc}>
      <div className={`${CONTENEUR} ${ESPACE_96} flex flex-wrap items-center gap-x-[72px] gap-y-14`}>
        <div className={`relative min-w-0 flex-[1_1_460px] pb-7 ${bloc.align === 'droite' ? 'ordi:order-2' : ''}`}>
          <ImageBloc media={media} modele="presentation" sizes="(min-width: 1240px) 560px, (min-width: 901px) 50vw, 100vw"
            className="block h-[280px] w-full rounded-3xl object-cover tab:h-[380px]" />
          {bloc.badge && (
            <p className={`absolute -right-3 bottom-0 m-0 rounded-[14px] px-[26px] py-[18px] text-[19px] leading-snug font-extrabold text-marine ${bloc.fond === 'ciel' ? 'bg-white' : 'bg-ciel'}`}>
              {bloc.badge}
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-5">
          <Surtitre clair={clair}>{bloc.surtitre}</Surtitre>
          <TitreSection clair={clair}>{bloc.title}</TitreSection>
          <RichText doc={bloc.body} className="text-[20px]" />
          {bloc.linkHref && bloc.linkLabel && <LienFleche href={bloc.linkHref} clair={clair}>{bloc.linkLabel}</LienFleche>}
        </div>
      </div>
    </section>
  )
}

/** Trois cartes numérotées (maquette : « Agir ensemble »). */
function Actions({ bloc }) {
  const cartes = [1, 2, 3].map((n) => ({
    n, icone: bloc[`c${n}Icon`], titre: bloc[`c${n}Title`], texte: bloc[`c${n}Text`], label: bloc[`c${n}Label`], href: bloc[`c${n}Href`],
  })).filter((c) => c.titre)
  if (!cartes.length) return null
  const clair = sombre(bloc.fond)
  return (
    <section className={FONDS[bloc.fond] ?? FONDS.blanc}>
      <div className={`${CONTENEUR} ${ESPACE} flex flex-col gap-9`}>
        <EnteteSection surtitre={bloc.surtitre} titre={bloc.title} clair={clair} />
        <div className={GRILLE_CARTES}>
          {cartes.map((c, i) => {
            // La première carte est foncée, comme dans la maquette.
            const fonce = i === 0
            const fond = fonce ? (bloc.fond === 'marine' ? 'bg-bleu text-white' : 'bg-marine text-white') : fondCarte(bloc.fond)
            return (
              <div key={c.n} className={`flex flex-col gap-3.5 rounded-[22px] p-[26px] tab:p-9 ${fond}`}>
                <div className={`flex items-center justify-between ${fonce ? '' : 'text-bleu'}`}>
                  <Icone nom={c.icone} taille={32} epaisseur={1.8} />
                  <span className={`text-[18px] font-extrabold ${fonce ? '' : 'text-marine'}`} aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                </div>
                <h3 className={`m-0 text-[28px] leading-tight font-extrabold ${fonce ? '' : 'text-marine'}`}>{c.titre}</h3>
                {c.texte && <p className="m-0 whitespace-pre-line">{c.texte}</p>}
                {c.href && c.label && <LienFleche href={c.href} clair={fonce} etire className="mt-auto">{c.label}</LienFleche>}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** Bande bleue avec un message et un gros bouton blanc (maquette : « Ensemble, pour eux »). */
function Appel({ bloc }) {
  return (
    <section className={`relative overflow-hidden text-white ${bloc.fond === 'marine' ? 'bg-marine' : 'bg-bleu'}`}>
      <svg width="220" height="200" viewBox="0 0 24 22" fill="none" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="0.4" aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-[4%] -translate-y-1/2 max-ordi:hidden">
        <path d="M12 20s-9-5.4-9-12a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.6-9 12-9 12z" />
      </svg>
      <div className={`${CONTENEUR} relative flex flex-wrap items-center justify-between gap-x-12 gap-y-7 py-[72px]`}>
        <div className="flex min-w-0 flex-[1_1_520px] flex-col gap-4">
          <Surtitre clair>{bloc.surtitre}</Surtitre>
          <TitreSection clair>{bloc.title}</TitreSection>
          {bloc.text && <p className="m-0 text-[20px] whitespace-pre-line">{bloc.text}</p>}
        </div>
        {bloc.buttonHref && bloc.buttonLabel && <Bouton href={bloc.buttonHref} variante="blanc" grand>{bloc.buttonLabel}</Bouton>}
      </div>
    </section>
  )
}

/** Libellé du lien « Voir tous » du bloc chiens, selon les chiens choisis. */
const VOIR_CHIENS = {
  adopter: 'Voir tous nos chiens à l’adoption',
  sos: 'Voir tous nos chiens à l’adoption',
  retraite: 'Voir tout le panier retraite',
  adoptes: 'Voir tous nos adoptés',
}

/** Les chiens, mis à jour tout seuls (maquette : « Ils ont besoin de vous »). */
function Chiens({ bloc, data, m }) {
  const { site } = useSite()
  const v = data.vivants[bloc.id]
  if (!v) return null
  const clair = sombre(bloc.fond)
  const vedette = bloc.layout !== 'grille'
  const [premier, ...autres] = v.items
  const conseil = vedette && bloc.adviceTitle
  const lien = v.total > 0 ? { href: v.lien, label: VOIR_CHIENS[bloc.which] ?? VOIR_CHIENS.adopter } : null
  return (
    <section className={FONDS[bloc.fond] ?? FONDS.ciel}>
      <div className={`${CONTENEUR} ${ESPACE} flex flex-col gap-8`}>
        <EnteteSection surtitre={bloc.surtitre} titre={bloc.title} lien={lien} clair={clair} />
        {v.items.length === 0 ? (
          <p className={`m-0 rounded-3xl p-[26px] text-[20px] tab:p-9 ${clair ? 'bg-white/10' : fondCarte(bloc.fond)}`}>
            Aucun chien pour le moment.{site.phone1 && <> Pour toute question, appelez-nous au <a href={telHref(site.phone1)} className="font-extrabold whitespace-nowrap">{site.phone1}</a>.</>}
          </p>
        ) : vedette ? (
          <>
            <div className="flex flex-wrap gap-6">
              <DogFeature dog={premier.data} media={m(premier.data?.cover)} href={`/chiens/${premier.slug}`} niveau={bloc.title ? 3 : 2} />
              {conseil && (
                <div className={`flex min-w-0 flex-[1_1_320px] flex-col gap-[18px] rounded-3xl p-[26px] text-white tab:p-9 ${bloc.fond === 'marine' ? 'bg-bleu' : 'bg-marine'}`}>
                  <h3 className="m-0 text-[30px] leading-[1.15] font-extrabold tab:text-[34px]">{bloc.adviceTitle}</h3>
                  {bloc.adviceText && <p className="m-0 whitespace-pre-line">{bloc.adviceText}</p>}
                  {bloc.adviceHref && bloc.adviceLabel && (
                    <Bouton href={bloc.adviceHref} variante="blanc" className="mt-auto self-start !min-h-[58px] !px-7 !py-4">{bloc.adviceLabel}</Bouton>
                  )}
                </div>
              )}
            </div>
            {autres.length > 0 && (
              <div className={GRILLE_LISTE}>
                {autres.map((i) => <DogCard key={i.id} dog={i.data} media={m(i.data?.cover)} href={`/chiens/${i.slug}`} niveau={bloc.title ? 3 : 2} />)}
              </div>
            )}
          </>
        ) : (
          <div className={GRILLE_LISTE}>
            {v.items.map((i) => <DogCard key={i.id} dog={i.data} media={m(i.data?.cover)} href={`/chiens/${i.slug}`} niveau={bloc.title ? 3 : 2} bordure={!bloc.fond || bloc.fond === 'blanc'} />)}
          </div>
        )}
        {bloc.note && <p className="m-0 text-[18px]">{bloc.note}</p>}
      </div>
    </section>
  )
}

/** Les dernières actualités (maquette : « Le journal ») : une grande carte et deux petites. */
function Actualites({ bloc, data, m }) {
  const v = data.vivants[bloc.id]
  if (!v) return null
  const clair = sombre(bloc.fond)
  const [premier, ...reste] = v.items
  const compactes = reste.slice(0, 2)
  const suite = reste.slice(2)
  const niveau = bloc.title ? 3 : 2
  const href = (i) => `/actualites/${i.slug}`
  return (
    <section className={FONDS[bloc.fond] ?? FONDS.pale}>
      <div className={`${CONTENEUR} ${ESPACE} flex flex-col gap-8`}>
        <EnteteSection surtitre={bloc.surtitre} titre={bloc.title} clair={clair}
          lien={{ href: bloc.category ? `/actualites?categorie=${bloc.category}` : '/actualites', label: 'Tout le journal' }} />
        {!premier ? (
          <p className="m-0 text-[20px]">Aucune actualité pour le moment.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-6">
              <ArticleFeature article={premier.data} media={m(premier.data?.cover)} date={premier.date} href={href(premier)} niveau={niveau} />
              {compactes.length > 0 && (
                <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-6">
                  {compactes.map((i, n) => (
                    <ArticleCompact key={i.id} article={i.data} date={i.date} href={href(i)} niveau={niveau}
                      fond={n === 0 ? (bloc.fond === 'ciel' ? 'blanc' : 'voile') : 'blanc'} />
                  ))}
                </div>
              )}
            </div>
            {suite.length > 0 && (
              <div className={GRILLE_LISTE}>
                {suite.map((i) => <ArticleCard key={i.id} article={i.data} media={m(i.data?.cover)} date={i.date} href={href(i)} niveau={niveau} />)}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/** Rond bleu avec un dessin (cartes de contact). */
function Rond({ children, inverse = false }) {
  return (
    <span className={`flex size-[60px] shrink-0 items-center justify-center rounded-full ${inverse ? 'bg-white text-bleu' : 'bg-bleu text-white'}`}>{children}</span>
  )
}

/**
 * Cartes de contact : téléphone, email, don par virement (reprises des Réglages).
 * Utilisées par le bloc « Nous contacter » et les pages Contact / Faire un don.
 */
export function CartesContact({ withDon = true, fond = 'blanc', niveau = 3 }) {
  const { site } = useSite()
  const Titre = `h${niveau}`
  const tels = [['phone1', 'phone1Label'], ['phone2', 'phone2Label']].filter(([t]) => site[t])
  const bordure = fond === 'blanc' ? 'border-2 border-voile' : 'bg-white'
  const titre = 'm-0 text-[26px] leading-tight font-extrabold text-marine'
  return (
    <div className={GRILLE_CARTES}>
      {tels.length > 0 && (
        <div className={`flex flex-col gap-3 rounded-[22px] p-[26px] tab:p-9 ${bordure}`}>
          <Rond><IconeTelephone taille={28} /></Rond>
          <Titre className={titre}>Par téléphone</Titre>
          {tels.map(([t, l]) => (
            <p key={t} className="m-0 flex flex-col">
              <a href={telHref(site[t])} className="text-[30px] leading-tight font-extrabold whitespace-nowrap no-underline">{site[t]}</a>
              {site[l] && <span className="text-[17px]">{site[l]}</span>}
            </p>
          ))}
          {site.hours && <p className="m-0 text-[17px] whitespace-pre-line">{site.hours}</p>}
        </div>
      )}
      {site.email && (
        <div className={`flex flex-col gap-3 rounded-[22px] p-[26px] tab:p-9 ${bordure}`}>
          <Rond><IconeMail taille={28} /></Rond>
          <Titre className={titre}>Par email</Titre>
          <a href={`mailto:${site.email}`} className="text-[22px] leading-snug font-extrabold underline underline-offset-[5px] [overflow-wrap:anywhere]">{site.email}</a>
          {site.emailText && <p className="m-0 text-[17px]">{site.emailText}</p>}
        </div>
      )}
      {withDon && (
        <div className={`flex flex-col gap-3 rounded-[22px] p-[26px] tab:p-9 ${fond === 'ciel' ? 'bg-white' : 'bg-ciel'}`}>
          <Rond inverse={fond !== 'ciel'}><IconeCoeur taille={28} /></Rond>
          <Titre className={titre}>Faire un don par virement</Titre>
          <p className="m-0 whitespace-pre-line">{site.donText || 'Appelez-nous ou écrivez-nous : nous vous transmettrons notre RIB.'}</p>
          {site.address && <p className="m-0 text-[17px] whitespace-pre-line"><strong>Par courrier :</strong><br />{site.address}</p>}
        </div>
      )}
    </div>
  )
}

/** Bloc « Nous contacter » (maquette : « Restons en contact »). */
function Coordonnees({ bloc }) {
  const clair = sombre(bloc.fond)
  return (
    <section className={FONDS[bloc.fond] ?? FONDS.blanc}>
      <div className={`${CONTENEUR} ${ESPACE} flex flex-col gap-9`}>
        <div className="flex flex-col gap-4">
          <EnteteSection surtitre={bloc.surtitre} titre={bloc.title} clair={clair} />
          {bloc.text && <p className="m-0 max-w-[760px] text-[20px] whitespace-pre-line">{bloc.text}</p>}
        </div>
        <CartesContact withDon={bloc.withDon !== false} fond={bloc.fond} niveau={bloc.title ? 3 : 2} />
      </div>
    </section>
  )
}

/* ── Blocs de contenu (colonne de lecture) ─────────────────────────────── */

const TONS = {
  info: 'bg-ciel',
  important: 'border-2 border-alerte/40 bg-alerte-fond',
  urgent: 'border-2 border-danger/40 bg-danger-fond',
  succes: 'border-2 border-succes/40 bg-succes-fond',
}

/** Vidéo YouTube : rien n'est chargé depuis YouTube avant le clic (vie privée, rapidité). */
function Video({ bloc }) {
  const [lancee, setLancee] = useState(false)
  const id = youtubeId(bloc.url)
  if (!id) return null
  return (
    <figure className="m-0 flex flex-col gap-3">
      <div className="relative aspect-video overflow-hidden rounded-3xl bg-marine">
        {lancee ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={bloc.caption}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" className="absolute inset-0 size-full border-0" />
        ) : (
          <button type="button" onClick={() => setLancee(true)} className="group absolute inset-0 flex size-full cursor-pointer items-center justify-center border-0 bg-transparent p-0">
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-85" />
            <span className="relative flex min-h-[60px] items-center gap-3 rounded-full bg-white px-7 text-[19px] font-bold text-marine shadow-lg group-hover:bg-ciel">
              <IconeLecture /> Regarder la vidéo<span className="sr-only"> : {bloc.caption}</span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="text-[17px]">{bloc.caption}</figcaption>
    </figure>
  )
}

/** Questions fréquentes : la réponse s'ouvre d'un clic. */
function Questions({ items }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((q) => (
        <details key={q.id} className="group rounded-[22px] border-2 border-voile bg-white open:border-bleu">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-[26px] py-4 text-[20px] leading-snug font-bold text-marine tab:px-8">
            {q.question}
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ciel text-bleu transition-transform group-open:rotate-45">
              <IconePlus />
            </span>
          </summary>
          <RichText doc={q.answer} className="px-[26px] pb-6 tab:px-8" />
        </details>
      ))}
    </div>
  )
}

/** Un bloc de contenu. */
function BlocContenu({ bloc, data, m }) {
  switch (bloc.type) {
    case 'titre': {
      const sous = bloc.level === '3'
      const Tag = sous ? 'h3' : 'h2'
      return (
        <div className={`flex flex-col gap-2.5 ${sous ? '' : 'pt-4'}`}>
          {!sous && <Surtitre>{bloc.surtitre}</Surtitre>}
          <Tag id={slugify(bloc.text) || undefined} className={`scroll-mt-6 text-marine ${sous ? 'm-0 text-[26px] leading-tight font-extrabold' : TITRE_SECTION}`}>{bloc.text}</Tag>
        </div>
      )
    }
    case 'texte':
      return <RichText doc={bloc.body} />
    case 'image': {
      const img = m(bloc.image)
      if (!img) return null
      const moyenne = bloc.size === 'moyenne'
      return (
        <figure className={`m-0 flex flex-col gap-3 ${moyenne ? 'mx-auto w-full max-w-[560px]' : ''}`}>
          {/* Jamais agrandie au-delà de sa taille réelle (elle deviendrait floue). */}
          <img {...imageProps(img, moyenne ? '(min-width: 601px) 560px, 100vw' : '(min-width: 901px) 820px, 100vw')} loading="lazy"
            className="mx-auto w-full rounded-3xl" style={{ ...imageProps(img).style, maxWidth: img.width }} />
          {bloc.caption && <figcaption className="text-center text-[17px]">{bloc.caption}</figcaption>}
        </figure>
      )
    }
    case 'imageTexte': {
      const img = m(bloc.image)
      return (
        <div className="grid items-center gap-8 tab:grid-cols-2 tab:gap-10">
          {img && <img {...imageProps(img, '(min-width: 601px) 400px, 100vw')} loading="lazy"
            className={`mx-auto w-full rounded-3xl ${bloc.align === 'droite' ? 'tab:order-2' : ''}`} style={{ ...imageProps(img).style, maxWidth: img.width }} />}
          <RichText doc={bloc.body} />
        </div>
      )
    }
    case 'encadre':
      return (
        <aside className={`flex flex-col gap-3 rounded-[22px] p-[26px] tab:p-9 ${TONS[bloc.tone] ?? TONS.info}`}>
          {bloc.title && <p className="m-0 text-[24px] leading-tight font-extrabold text-marine">{bloc.title}</p>}
          <RichText doc={bloc.body} />
        </aside>
      )
    case 'galerie': {
      const imgs = (bloc.images ?? []).map(m).filter(Boolean)
      return (
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 tab:grid-cols-3">
          {imgs.map((img) => (
            <li key={img.id}>
              <a href={mediaUrl(img.keyLarge)} className="block overflow-hidden rounded-2xl">
                <img {...imageProps(img, '(min-width: 601px) 280px, 50vw')} loading="lazy" className="aspect-square w-full object-cover transition-transform hover:scale-105" />
                <span className="sr-only">Agrandir la photo{img.alt ? ` : ${img.alt}` : ''}</span>
              </a>
            </li>
          ))}
        </ul>
      )
    }
    case 'video':
      return <Video bloc={bloc} />
    case 'separateur':
      return <hr className="my-2 w-full border-0 border-t-2 border-voile" />
  }
  // Bloc apporté par une extension.
  const def = getBlockType(bloc.type)
  if (def?.Render && (!def.plugin || data.pluginsActifs?.includes(def.plugin))) {
    const Render = def.Render
    return <PluginBoundary id={def.plugin}><Render bloc={bloc} data={data.vivants[bloc.id]} medias={data.medias} /></PluginBoundary>
  }
  return null
}

/* ── Assemblage ────────────────────────────────────────────────────────── */

const SECTIONS = { hero: Hero, engagements: Engagements, presentation: Presentation, actions: Actions, appel: Appel, chiens: Chiens, actualites: Actualites, coordonnees: Coordonnees }

/** Fond d'un groupe (pour ne pas doubler l'espace entre deux bandes de même couleur). */
function fondDe(g) {
  if (g.type === 'contenu') return 'blanc'
  const b = g.items[0]
  if (b.type === 'hero') return 'ciel'
  if (b.type === 'engagements') return 'marine'
  if (b.type === 'appel') return b.fond === 'marine' ? 'marine' : 'bleu'
  return b.fond || getBlockType(b.type)?.fields.find((f) => f.name === 'fond')?.default || 'blanc'
}

/**
 * Affiche les blocs d'une page. Les blocs de contenu qui se suivent forment une colonne de lecture ;
 * les questions qui se suivent forment une seule liste ; les boutons qui se suivent sont côte à côte.
 * @param {{ blocks: any[], data: BlocksData, h1?: boolean }} props h1 : la bannière en tête porte le titre de la page
 */
export function Blocks({ blocks, data, h1 = false }) {
  const m = (id) => (id ? data.medias[id] : null)
  /** @type {{ type: string, items: any[] }[]} */
  const groupes = []
  for (const b of blocks ?? []) {
    const dernier = groupes.at(-1)
    if (SECTIONS[b.type]) groupes.push({ type: b.type, items: [b] })
    else if (dernier?.type === 'contenu') dernier.items.push(b)
    else groupes.push({ type: 'contenu', items: [b] })
  }

  return groupes.map((g, index) => {
    const b = g.items[0]
    if (g.type !== 'contenu') {
      const Section = SECTIONS[g.type]
      if (g.type === 'hero') return <Hero key={b.id} bloc={b} media={m(b.image)} niveau={h1 && index === 0 ? 1 : 2} />
      if (g.type === 'presentation') return <Presentation key={b.id} bloc={b} media={m(b.image)} />
      return <Section key={b.id} bloc={b} data={data} m={m} />
    }
    // Colonne de lecture : sous-groupes de questions et de boutons.
    const sous = []
    for (const x of g.items) {
      const d = sous.at(-1)
      if ((x.type === 'question' || x.type === 'bouton') && d?.type === x.type) d.items.push(x)
      else sous.push({ type: x.type, items: [x] })
    }
    const colle = index > 0 && fondDe(groupes[index - 1]) === 'blanc'
    return (
      <div key={b.id} className={`${CONTENEUR} ${ESPACE} ${colle ? '!pt-0' : ''}`}>
        <div className="mx-auto flex max-w-[820px] flex-col gap-8">
          {sous.map((s) => {
            if (s.type === 'question') return <Questions key={s.items[0].id} items={s.items} />
            if (s.type === 'bouton') return (
              <div key={s.items[0].id} className="flex flex-wrap gap-4">
                {s.items.map((x) => <Bouton key={x.id} href={x.href} variante={x.style === 'secondaire' ? 'contour' : 'bleu'}>{x.label}</Bouton>)}
              </div>
            )
            return <BlocContenu key={s.items[0].id} bloc={s.items[0]} data={data} m={m} />
          })}
        </div>
      </div>
    )
  })
}

/** Une page complète : en-tête (sauf si elle commence par une grande bannière), puis ses blocs. */
export function PageView({ page, data }) {
  const blocs = page.blocks ?? []
  const banniere = blocs[0]?.type === 'hero'
  const cache = banniere || page.hideTitle
  return (
    <article>
      {!banniere && <EntetePage titre={page.title} intro={page.intro} cache={page.hideTitle} />}
      {page.hideTitle && !banniere && page.intro && (
        <div className={`${CONTENEUR} pt-12`}><p className="m-0 mx-auto max-w-[820px] text-[22px]">{page.intro}</p></div>
      )}
      <Blocks blocks={blocs} data={data} h1={cache && banniere} />
    </article>
  )
}
