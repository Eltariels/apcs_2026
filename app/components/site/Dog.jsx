import { useState } from 'react'
import { COMPATIBILITE, DOG_BREEDS, DOG_SEX, DOG_STATUS, ageLabel, optionLabel } from '~/content/dogs.js'
import { focalPosition, imageProps, mediaUrl } from '~/lib/format.js'
import { RichText } from '~/components/RichText.jsx'
import { isDocEmpty } from '~/content/richtext.js'
import { telHref } from '~/content/fields.js'
import { useSite } from './SiteLayout.jsx'

// Affichage public d'un chien (carte dans les listes, fiche complète).
// Mise en page PROVISOIRE : sera adaptée à la maquette choisie par l'association.


/** « 2026-12-11 » → « 11 décembre 2026 ». */
function dateFr(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return ''
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))
}

const BADGES = {
  sos: 'bg-danger text-white',
  adoption: 'bg-white text-marine',
  retraite: 'bg-white text-marine',
  reserve: 'bg-alerte-fond text-alerte',
  adopte: 'bg-succes text-white',
  disparu: 'bg-marine text-white',
}

export function DogBadge({ status, className = '' }) {
  const label = status === 'sos' ? 'Urgent – S.O.S' : optionLabel(DOG_STATUS, status)
  return <span className={`inline-block rounded-full px-3.5 py-1.5 text-base font-bold ${BADGES[status] ?? 'bg-white text-marine'} ${className}`}>{label}</span>
}

/** Ligne d'infos courte : « Colley à poil long · Mâle · 3 ans ». */
export function dogInfos(d) {
  return [optionLabel(DOG_BREEDS, d.race), optionLabel(DOG_SEX, d.sex), ageLabel(d.birthDate)].filter(Boolean).join(' · ')
}

/** Carte d'un chien dans une liste. */
export function DogCard({ dog, media, href, niveau = 2 }) {
  const Titre = `h${niveau}`
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border-2 border-bordure bg-white">
      <div className="relative">
        {media
          ? <img {...imageProps(media, '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw')} alt={media.alt || `Photo de ${dog.title}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          : <div className="aspect-[4/3] bg-ciel" aria-hidden="true" />}
        <DogBadge status={dog.dogStatus} className="absolute top-3 left-3" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <Titre className="text-2xl font-extrabold text-marine">{dog.title}</Titre>
        <p className="text-lg">{dogInfos(dog)}</p>
        {dog.location && <p className="text-discret">Se trouve : {dog.location}</p>}
        {dog.character && <p className="text-discret">{dog.character}</p>}
        <a href={href} className="mt-auto inline-flex min-h-12 items-center justify-center rounded-full bg-ciel px-5 font-bold text-marine no-underline hover:bg-bleu hover:text-white">
          Voir sa fiche<span className="sr-only"> : {dog.title}</span>
        </a>
      </div>
    </article>
  )
}

function Compat({ label, value }) {
  const txt = optionLabel(COMPATIBILITE, value) || 'À tester / on ne sait pas'
  const style = value === 'oui' ? 'text-succes' : value === 'non' ? 'text-danger' : 'text-discret'
  return (
    <div className="flex justify-between gap-4 border-b border-bordure py-2.5 last:border-0">
      <dt>{label}</dt><dd className={`font-bold ${style}`}>{value === 'oui' ? '✓ ' : value === 'non' ? '✕ ' : ''}{txt.replace(' / on ne sait pas', '')}</dd>
    </div>
  )
}

/** Fiche complète d'un chien. */
export function DogView({ dog, medias }) {
  const photos = [dog.cover, ...(dog.gallery ?? [])].map((id) => medias[id]).filter(Boolean)
  const [index, setIndex] = useState(0)
  const photo = photos[index]
  const auxSoins = dog.dogStatus === 'adopte' || dog.dogStatus === 'disparu'
  const { site } = useSite()
  const sante = [
    dog.sterilized && 'Stérilisé(e)',
    dog.identified && 'Identifié(e)',
    dog.vaccinated && 'Vaccins à jour',
  ].filter(Boolean)

  return (
    <article className="mx-auto max-w-5xl px-5 py-10">
      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div>
          {photo
            ? <img {...imageProps(photo, '(min-width: 1024px) 560px, 100vw')} alt={photo.alt || `Photo de ${dog.title}`} className="aspect-[4/3] w-full rounded-2xl object-cover" />
            : <div className="aspect-[4/3] rounded-2xl bg-ciel" aria-hidden="true" />}
          {photos.length > 1 && (
            <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-5" aria-label="Autres photos">
              {photos.map((p, i) => (
                <li key={p.id}>
                  <button type="button" onClick={() => setIndex(i)} aria-label={`Voir la photo ${i + 1} sur ${photos.length}`} aria-pressed={i === index}
                    className={`block overflow-hidden rounded-lg border-4 ${i === index ? 'border-bleu' : 'border-transparent'}`}>
                    <img src={mediaUrl(p.keyThumb)} alt="" className="aspect-square w-full object-cover" style={{ objectPosition: focalPosition(p) }} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-5">
          <div><DogBadge status={dog.dogStatus} /></div>
          <h1 className="text-5xl font-extrabold text-marine">{dog.title}</h1>
          <p className="text-xl">{dogInfos(dog)}</p>
          {dog.color && <p className="text-lg text-discret">Robe : {dog.color}</p>}
          {dog.location && !auxSoins && <p className="text-lg text-discret">Se trouve : {dog.location}</p>}
          {dog.dogStatus === 'adopte' && dateFr(dog.adoptedAt) && <p className="text-lg font-semibold text-succes">Adopté le {dateFr(dog.adoptedAt)}</p>}
          {dog.character && <p className="text-xl font-semibold text-marine">« {dog.character} »</p>}

          {!auxSoins && (
            <div className="rounded-2xl bg-ciel p-5">
              <p className="text-lg font-bold text-marine">{dog.title} vous intéresse ?</p>
              <p className="mt-1">Appelez-nous, nous vous parlerons de lui et de l’adoption.</p>
              <a href={telHref(site.phone1)} className="mt-3 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-bleu px-6 text-xl font-bold text-white no-underline hover:bg-marine">
                Appeler le {site.phone1}
              </a>
            </div>
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div>
          {dog.body && !isDocEmpty(dog.body) && (
            <section>
              <h2 className="mb-3 text-3xl font-extrabold text-marine">Son histoire</h2>
              <RichText doc={dog.body} className="text-lg" />
            </section>
          )}
          {dog.needs && !auxSoins && (
            <section className="mt-8">
              <h2 className="mb-3 text-2xl font-extrabold text-marine">La famille idéale</h2>
              <p className="text-lg">{dog.needs}</p>
            </section>
          )}
        </div>
        <aside className="flex flex-col gap-6">
          <section className="rounded-2xl border-2 border-bordure p-5">
            <h2 className="mb-2 text-xl font-extrabold text-marine">Caractère</h2>
            <dl className="text-lg">
              <Compat label="Avec les chiens" value={dog.okDogs} />
              <Compat label="Avec les chats" value={dog.okCats} />
              <Compat label="Avec les enfants" value={dog.okKids} />
            </dl>
          </section>
          {(sante.length > 0 || dog.health) && (
            <section className="rounded-2xl border-2 border-bordure p-5">
              <h2 className="mb-2 text-xl font-extrabold text-marine">Santé</h2>
              {sante.length > 0 && <ul className="flex flex-col gap-1 text-lg">{sante.map((s) => <li key={s}>✓ {s}</li>)}</ul>}
              {dog.health && <p className="mt-2 text-lg">{dog.health}</p>}
            </section>
          )}
        </aside>
      </div>
    </article>
  )
}
