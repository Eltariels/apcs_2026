import { ARTICLE_CATEGORIES } from '~/content/types.js'
import { docToText, truncate } from '~/content/richtext.js'
import { imageProps } from '~/lib/format.js'
import { RichText } from '~/components/RichText.jsx'

const categorie = (v) => ARTICLE_CATEGORIES.find((c) => c.value === v)?.label ?? ''

export function dateLongue(ms) {
  return ms ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(new Date(ms)) : ''
}

/** Résumé affiché : celui saisi, sinon le début du texte. */
export function resume(article, max = 200) {
  return article.excerpt || truncate(docToText(article.body), max)
}

/** Page d'une actualité. */
export function ArticleView({ article, medias, date, archive = false }) {
  const cover = article.cover ? medias[article.cover] : null
  return (
    <article className="mx-auto max-w-3xl px-5 py-10">
      {archive && (
        <p className="mb-6 rounded-xl bg-fond px-4 py-3 font-semibold text-discret">
          Cet article est archivé. Il peut contenir des informations qui ne sont plus d’actualité.
        </p>
      )}
      <p className="text-sm font-bold tracking-widest text-bleu uppercase">{categorie(article.category)}</p>
      <h1 className="mt-2 text-4xl leading-tight font-extrabold text-marine md:text-5xl">{article.title}</h1>
      {date && <p className="mt-3 text-discret">Publié le {dateLongue(date)}</p>}
      {cover && (
        <img {...imageProps(cover, '(min-width: 768px) 720px, 100vw')}
          className="mt-8 aspect-[16/9] w-full rounded-2xl object-cover" />
      )}
      <RichText doc={article.body} className="mt-8 text-lg" />
      <p className="mt-12"><a href="/actualites" className="font-bold text-bleu underline underline-offset-4">← Toutes les actualités</a></p>
    </article>
  )
}

/** Carte dans la liste des actualités. */
export function ArticleCard({ article, media, date, href, niveau = 2 }) {
  const Titre = `h${niveau}`
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-bordure bg-white">
      {media
        ? <img {...imageProps(media, '(min-width: 768px) 33vw, 100vw')} loading="lazy" className="aspect-[4/3] w-full object-cover" />
        : <div className="aspect-[4/3] bg-ciel" aria-hidden="true" />}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-sm font-bold tracking-wide text-bleu uppercase">{categorie(article.category)}</p>
        <Titre className="text-xl leading-snug font-extrabold text-marine">{article.title}</Titre>
        {date && <p className="text-sm text-discret">{dateLongue(date)}</p>}
        <p className="text-discret">{resume(article, 160)}</p>
        <a href={href} className="mt-auto pt-2 font-bold text-bleu underline underline-offset-4">Lire l’article<span className="sr-only"> : {article.title}</span></a>
      </div>
    </article>
  )
}
