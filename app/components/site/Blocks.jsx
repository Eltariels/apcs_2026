import { useState } from 'react'
import { getBlockType, youtubeId } from '~/content/blocks.js'
import { telHref } from '~/content/fields.js'
import { slugify } from '~/content/slug.js'
import { imageProps, mediaUrl } from '~/lib/format.js'
import { RichText } from '~/components/RichText.jsx'
import { PluginBoundary } from '~/components/PluginBoundary.jsx'
import { ArticleCard } from './Article.jsx'
import { DogCard } from './Dog.jsx'
import { useSite } from './SiteLayout.jsx'

// Affichage public des pages en blocs.
// Mise en page PROVISOIRE : sera adaptée à la maquette choisie par l'association.

/** @typedef {{ medias: Record<string, any>, vivants: Record<string, any>, pluginsActifs?: string[] }} BlocksData */

const TONS = {
  info: 'border-bleu/30 bg-ciel text-marine',
  important: 'border-alerte/40 bg-alerte-fond text-encre',
  urgent: 'border-danger/40 bg-danger-fond text-encre',
  succes: 'border-succes/40 bg-succes-fond text-encre',
}

const BOUTON = {
  principal: 'bg-bleu text-white hover:bg-marine',
  secondaire: 'border-2 border-marine bg-white text-marine hover:bg-ciel',
}

/** Un bouton (le texte devient « Appeler le … » de lui-même pour un téléphone). */
function Bouton({ bloc }) {
  return (
    <a href={bloc.href} className={`inline-flex min-h-14 items-center justify-center rounded-full px-8 text-xl font-bold no-underline ${BOUTON[bloc.style] ?? BOUTON.principal}`}>
      {bloc.label}
    </a>
  )
}

/** Vidéo YouTube : rien n'est chargé depuis YouTube avant le clic (vie privée, rapidité). */
function Video({ bloc }) {
  const [lancee, setLancee] = useState(false)
  const id = youtubeId(bloc.url)
  if (!id) return null
  return (
    <figure className="flex flex-col gap-2">
      <div className="relative aspect-video overflow-hidden rounded-2xl bg-marine">
        {lancee ? (
          <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={bloc.caption}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen" className="absolute inset-0 size-full" />
        ) : (
          <button type="button" onClick={() => setLancee(true)} className="group absolute inset-0 flex size-full items-center justify-center">
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-80" />
            <span className="relative flex items-center gap-3 rounded-full bg-white px-6 py-3 text-xl font-bold text-marine shadow-lg group-hover:bg-ciel">
              <span aria-hidden="true">▶</span> Regarder la vidéo<span className="sr-only"> : {bloc.caption}</span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="text-discret">{bloc.caption}</figcaption>
    </figure>
  )
}

/** Coordonnées de l'association (reprises des Réglages). */
function Coordonnees({ bloc }) {
  const { site } = useSite()
  const tels = [['phone1', 'phone1Label'], ['phone2', 'phone2Label']].filter(([t]) => site[t])
  return (
    <section className="rounded-2xl bg-ciel p-6 md:p-8">
      {bloc.title && <h2 className="text-3xl font-extrabold text-marine">{bloc.title}</h2>}
      {bloc.text && <p className="mt-3 text-xl whitespace-pre-line">{bloc.text}</p>}
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {tels.map(([t, l]) => (
          <div key={t} className="rounded-xl bg-white p-4">
            {site[l] && <p className="text-discret">{site[l]}</p>}
            <a href={telHref(site[t])} className="mt-1 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-bleu px-6 text-xl font-bold text-white no-underline hover:bg-marine">
              Appeler le {site[t]}
            </a>
          </div>
        ))}
      </div>
      {site.hours && <p className="mt-4 text-lg">{site.hours}</p>}
      {site.email && <p className="mt-2 text-lg">Par email : <a href={`mailto:${site.email}`} className="font-bold text-bleu">{site.email}</a></p>}
      {bloc.withDon && site.donText && (
        <div className="mt-6 border-t border-bleu/20 pt-5">
          <h3 className="text-2xl font-extrabold text-marine">Faire un don</h3>
          <p className="mt-2 text-lg whitespace-pre-line">{site.donText}</p>
          {site.address && <p className="mt-2 text-lg whitespace-pre-line">{site.address}</p>}
        </div>
      )}
    </section>
  )
}

/** Un bloc. */
function Bloc({ bloc, data }) {
  const m = (id) => (id ? data.medias[id] : null)
  switch (bloc.type) {
    case 'titre': {
      const Tag = bloc.level === '3' ? 'h3' : 'h2'
      return <Tag id={slugify(bloc.text) || undefined} className={`scroll-mt-6 font-extrabold text-marine ${bloc.level === '3' ? 'text-2xl' : 'text-3xl md:text-4xl'}`}>{bloc.text}</Tag>
    }
    case 'texte':
      return <RichText doc={bloc.body} className="text-lg" />
    case 'image': {
      const img = m(bloc.image)
      if (!img) return null
      const moyenne = bloc.size === 'moyenne'
      return (
        <figure className={`flex flex-col gap-2 ${moyenne ? 'mx-auto max-w-xl' : ''}`}>
          {/* Jamais agrandie au-delà de sa taille réelle (elle deviendrait floue). */}
          <img {...imageProps(img, moyenne ? '(min-width: 640px) 576px, 100vw' : '(min-width: 1024px) 960px, 100vw')} loading="lazy"
            className="mx-auto w-full rounded-2xl" style={{ maxWidth: img.width }} />
          {bloc.caption && <figcaption className="text-center text-discret">{bloc.caption}</figcaption>}
        </figure>
      )
    }
    case 'imageTexte': {
      const img = m(bloc.image)
      return (
        <div className="grid items-center gap-8 md:grid-cols-2">
          {img && <img {...imageProps(img, '(min-width: 768px) 480px, 100vw')} loading="lazy" style={{ maxWidth: img.width }}
            className={`mx-auto w-full rounded-2xl ${bloc.align === 'droite' ? 'md:order-2' : ''}`} />}
          <RichText doc={bloc.body} className="text-lg" />
        </div>
      )
    }
    case 'bouton':
      return <div><Bouton bloc={bloc} /></div>
    case 'encadre':
      return (
        <aside className={`rounded-2xl border-2 p-6 ${TONS[bloc.tone] ?? TONS.info}`}>
          {bloc.title && <p className="mb-2 text-2xl font-extrabold">{bloc.title}</p>}
          <RichText doc={bloc.body} className="text-lg" />
        </aside>
      )
    case 'galerie': {
      const imgs = (bloc.images ?? []).map(m).filter(Boolean)
      return (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {imgs.map((img) => (
            <li key={img.id}>
              <a href={mediaUrl(img.keyLarge)} className="block overflow-hidden rounded-xl">
                <img {...imageProps(img, '(min-width: 768px) 320px, 50vw')} loading="lazy" className="aspect-square w-full object-cover transition-transform hover:scale-105" />
                <span className="sr-only">Agrandir la photo</span>
              </a>
            </li>
          ))}
        </ul>
      )
    }
    case 'video':
      return <Video bloc={bloc} />
    case 'coordonnees':
      return <Coordonnees bloc={bloc} />
    case 'chiens': {
      const v = data.vivants[bloc.id]
      if (!v) return null
      return (
        <section className="flex flex-col gap-6">
          {bloc.title && <h2 className="text-3xl font-extrabold text-marine md:text-4xl">{bloc.title}</h2>}
          {v.items.length === 0
            ? <p className="text-lg text-discret">Aucun chien pour le moment.</p>
            : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {v.items.map((i) => <DogCard key={i.id} dog={i.data} media={m(i.data?.cover)} href={`/chiens/${i.slug}`} niveau={bloc.title ? 3 : 2} />)}
              </div>
            )}
          {v.total > v.items.length && <p><a href={v.lien} className="text-xl font-bold text-bleu">Voir les {v.total} chiens →</a></p>}
        </section>
      )
    }
    case 'actualites': {
      const v = data.vivants[bloc.id]
      if (!v) return null
      return (
        <section className="flex flex-col gap-6">
          {bloc.title && <h2 className="text-3xl font-extrabold text-marine md:text-4xl">{bloc.title}</h2>}
          {v.items.length === 0
            ? <p className="text-lg text-discret">Aucune actualité pour le moment.</p>
            : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {v.items.map((i) => <ArticleCard key={i.id} article={i.data} media={m(i.data?.cover)} date={i.date} href={`/actualites/${i.slug}`} niveau={bloc.title ? 3 : 2} />)}
              </div>
            )}
          <p><a href={bloc.category ? `/actualites?categorie=${bloc.category}` : '/actualites'} className="text-xl font-bold text-bleu">Toutes les actualités →</a></p>
        </section>
      )
    }
    case 'separateur':
      return <hr className="border-t-2 border-bordure" />
  }
  // Bloc apporté par une extension.
  const def = getBlockType(bloc.type)
  if (def?.Render && (!def.plugin || data.pluginsActifs?.includes(def.plugin))) {
    const Render = def.Render
    return <PluginBoundary id={def.plugin}><Render bloc={bloc} data={data.vivants[bloc.id]} medias={data.medias} /></PluginBoundary>
  }
  return null
}

/**
 * Affiche les blocs d'une page. Les questions qui se suivent forment une seule liste,
 * les boutons qui se suivent sont alignés côte à côte.
 * @param {{ blocks: any[], data: BlocksData }} props
 */
export function Blocks({ blocks, data }) {
  /** @type {{ type: string, items: any[] }[]} */
  const groupes = []
  for (const b of blocks ?? []) {
    const dernier = groupes.at(-1)
    if ((b.type === 'question' || b.type === 'bouton') && dernier?.type === b.type) dernier.items.push(b)
    else groupes.push({ type: b.type, items: [b] })
  }
  return (
    <div className="flex flex-col gap-10">
      {groupes.map((g) => {
        if (g.type === 'question') return (
          <div key={g.items[0].id} className="flex flex-col gap-3">
            {g.items.map((q) => (
              <details key={q.id} className="group rounded-2xl border-2 border-bordure bg-white open:border-bleu">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 text-xl font-bold text-marine">
                  {q.question}
                  <span aria-hidden="true" className="text-3xl leading-none text-bleu transition-transform group-open:rotate-45">+</span>
                </summary>
                <RichText doc={q.answer} className="px-6 pb-5 text-lg" />
              </details>
            ))}
          </div>
        )
        if (g.type === 'bouton') return (
          <div key={g.items[0].id} className="flex flex-wrap gap-4">
            {g.items.map((b) => <Bouton key={b.id} bloc={b} />)}
          </div>
        )
        return <Bloc key={g.items[0].id} bloc={g.items[0]} data={data} />
      })}
    </div>
  )
}

/** Une page complète : titre, introduction, blocs. */
export function PageView({ page, data }) {
  return (
    <article className="mx-auto max-w-5xl px-5 py-10">
      <header className={page.hideTitle ? 'sr-only' : 'mb-10'}>
        <h1 className="text-4xl leading-tight font-extrabold text-marine md:text-5xl">{page.title}</h1>
        {page.intro && <p className="mt-4 max-w-3xl text-2xl text-discret">{page.intro}</p>}
      </header>
      {page.hideTitle && page.intro && <p className="mb-10 max-w-3xl text-2xl text-discret">{page.intro}</p>}
      <Blocks blocks={page.blocks} data={data} />
    </article>
  )
}
