import { ARTICLE_CATEGORIES } from '~/content/types.js'
import { docToText, truncate } from '~/content/richtext.js'
import { imageProps } from '~/lib/format.js'
import { RichText } from '~/components/RichText.jsx'
import { CONTENEUR, IconeCalendrier, IconeLettre, IconeRetour } from './ui.jsx'
import { FilAriane } from './Page.jsx'

// Affichage public des actualités (« Le journal », maquette « Horizon bleu »).

export const categorie = (v) => ARTICLE_CATEGORIES.find((c) => c.value === v)?.label ?? ''

export function dateLongue(ms) {
  return ms ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(new Date(ms)) : ''
}

/** Résumé affiché : celui saisi, sinon le début du texte. */
export function resume(article, max = 200) {
  return article.excerpt || truncate(docToText(article.body), max)
}

/** Grand signe décoratif des petites cartes du journal : « 05 » pour « 5 façons… », « ? » pour une question. */
export function signeArticle(article) {
  const n = /^\s*(\d{1,2})\b/.exec(article.title ?? '')
  if (n) return n[1].padStart(2, '0')
  if ((article.title ?? '').includes('?')) return '?'
  if (article.category === 'sos') return '!'
  return '“'
}

const SURTITRE_CARTE = 'm-0 text-[15px] leading-normal font-extrabold tracking-[0.1em] text-bleu uppercase'
const LIEN_LIRE = 'self-start py-1 text-[19px] font-extrabold underline underline-offset-[5px]'

/** Image d'un article, ou un fond bleu avec une lettre s'il n'en a pas. */
function Couverture({ media, className, sizes }) {
  if (!media) return <div className={`flex items-center justify-center bg-voile text-bleu ${className}`} aria-hidden="true"><IconeLettre taille={64} epaisseur={1.6} /></div>
  return <img {...imageProps(media, sizes)} alt={media.alt ?? ''} loading="lazy" className={`object-cover ${className}`} />
}

/** Grande carte (le dernier article du journal). */
export function ArticleFeature({ article, media, date, href, niveau = 3 }) {
  const Titre = `h${niveau}`
  return (
    <article className="flex min-w-0 flex-[1_1_520px] flex-wrap overflow-hidden rounded-3xl bg-white">
      <Couverture media={media} sizes="(min-width: 1240px) 320px, (min-width: 601px) 50vw, 100vw" className="block min-h-[280px] min-w-0 flex-[1_1_220px] tab:min-h-[320px]" />
      <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-3 p-[26px] tab:p-8">
        <p className={SURTITRE_CARTE}>{categorie(article.category)}</p>
        <Titre className="m-0 text-[30px] leading-[1.15] font-extrabold text-marine tab:text-[34px]">{article.title}</Titre>
        <p className="m-0">{resume(article, 180)}</p>
        {date && <p className="m-0 mt-auto pt-1 text-[17px] font-semibold">{dateLongue(date)}</p>}
        <a href={href} className={LIEN_LIRE}>Lire l’article<span className="sr-only"> : {article.title}</span></a>
      </div>
    </article>
  )
}

/** Petite carte avec un grand signe en italique (maquette : « 05 », « ? »). */
export function ArticleCompact({ article, date, href, niveau = 3, fond = 'voile' }) {
  const Titre = `h${niveau}`
  return (
    <article className={`flex flex-1 flex-wrap items-center gap-x-7 gap-y-3 rounded-3xl p-[26px] tab:p-[30px] ${fond === 'voile' ? 'bg-voile' : 'bg-white'}`}>
      <span className="w-[72px] text-center font-serif text-[72px] leading-none text-bleu italic" aria-hidden="true">{signeArticle(article)}</span>
      <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-2">
        <p className={SURTITRE_CARTE}>{categorie(article.category)}</p>
        <Titre className="m-0 text-[24px] leading-[1.25] font-extrabold text-marine tab:text-[26px]">{article.title}</Titre>
        {date && <p className="m-0 text-[17px] font-semibold">{dateLongue(date)}</p>}
        <a href={href} className={LIEN_LIRE}>Lire l’article<span className="sr-only"> : {article.title}</span></a>
      </div>
    </article>
  )
}

/** Carte classique (liste du journal, « À lire aussi »). */
export function ArticleCard({ article, media, date, href, niveau = 3 }) {
  const Titre = `h${niveau}`
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-3xl bg-white">
      <Couverture media={media} sizes="(min-width: 1240px) 400px, (min-width: 601px) 50vw, 100vw" className="aspect-[16/10] w-full" />
      <div className="flex flex-1 flex-col gap-2.5 p-[26px] tab:p-8">
        <p className={SURTITRE_CARTE}>{categorie(article.category)}</p>
        <Titre className="m-0 text-[24px] leading-[1.25] font-extrabold text-marine tab:text-[26px]">{article.title}</Titre>
        <p className="m-0">{resume(article, 150)}</p>
        {date && <p className="m-0 mt-auto pt-1 text-[17px] font-semibold">{dateLongue(date)}</p>}
        <a href={href} className={LIEN_LIRE}>Lire l’article<span className="sr-only"> : {article.title}</span></a>
      </div>
    </article>
  )
}

/** Page d'une actualité. */
export function ArticleView({ article, medias, date, archive = false }) {
  const cover = article.cover ? medias[article.cover] : null
  return (
    <article>
      <header className="bg-ciel">
        <div className={`${CONTENEUR} flex flex-col gap-5 pt-8 pb-12 tab:pb-16 ${cover ? 'ordi:pb-[150px]' : 'ordi:pb-[72px]'}`}>
          <FilAriane etapes={[{ href: '/actualites', label: 'Le journal' }]} actuelle={article.title} />
          <div className="mx-auto flex w-full max-w-[868px] flex-col gap-4 pt-4">
            <p className="m-0 text-[16px] font-extrabold tracking-[0.14em] text-bleu uppercase">{categorie(article.category)}</p>
            <h1 className="m-0 text-[38px] leading-[1.12] font-extrabold tracking-[-0.01em] text-marine tab:text-[54px] tab:leading-[1.08]">{article.title}</h1>
            {date && <p className="m-0 flex items-center gap-3 text-[18px] font-semibold"><IconeCalendrier className="text-bleu" />Publié le {dateLongue(date)}</p>}
          </div>
        </div>
      </header>
      <div className={`${CONTENEUR} pb-12 tab:pb-16 ordi:pb-[88px]`}>
        <div className="mx-auto flex max-w-[868px] flex-col gap-10">
          {cover && (
            <img {...imageProps(cover, '(min-width: 901px) 820px, 100vw')}
              className="-mx-6 mt-0 aspect-[16/9] w-[calc(100%+3rem)] max-w-none object-cover tab:mx-0 tab:mt-10 tab:w-full tab:rounded-3xl ordi:-mt-[110px] ordi:shadow-[0_20px_50px_rgba(11,52,71,0.18)]" />
          )}
          {archive && (
            <p className={`m-0 rounded-[22px] border-2 border-voile bg-pale px-6 py-4 font-semibold ${cover ? '' : 'mt-10'}`}>
              Cet article est archivé. Il peut contenir des informations qui ne sont plus d’actualité.
            </p>
          )}
          <RichText doc={article.body} className={cover || archive ? '' : 'mt-10'} />
          <p className="m-0 border-t-2 border-voile pt-8">
            <a href="/actualites" className="inline-flex items-center gap-3 py-2 text-[19px] font-extrabold underline underline-offset-[5px]">
              <IconeRetour />Tout le journal
            </a>
          </p>
        </div>
      </div>
    </article>
  )
}
