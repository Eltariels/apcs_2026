import { useState } from 'react'
import { COMPATIBILITE, DOG_BREEDS, DOG_SEX, DOG_STATUS, ageLabel, optionLabel } from '~/content/dogs.js'
import { focalPosition, imageProps, mediaUrl } from '~/lib/format.js'
import { RichText } from '~/components/RichText.jsx'
import { isDocEmpty } from '~/content/richtext.js'
import { telHref } from '~/content/fields.js'
import { useSite } from './SiteLayout.jsx'
import { Bouton, CONTENEUR, IconeCoche, IconeFermer, IconeGauche, IconeDroite, IconeMail, IconePatte, IconeTelephone, Pastille } from './ui.jsx'

// Affichage public d'un chien (maquette « Horizon bleu ») : carte dans les listes, grande carte, fiche complète.

/** « 2026-12-11 » → « 11 décembre 2026 ». */
export function dateFr(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? '')) return ''
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`))
}

const TONS_SITUATION = { sos: 'urgent', reserve: 'reserve', adopte: 'succes', disparu: 'marine' }

/** Pastille de la situation du chien (« S.O.S – urgent », « Réservé »…). */
export function DogBadge({ status, className = '' }) {
  const label = optionLabel(DOG_STATUS, status)
  if (!label) return null
  return <Pastille ton={TONS_SITUATION[status] ?? 'blanc'} className={className}>{label}</Pastille>
}

const majuscule = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '')

/** Ligne d'infos courte : « Colley à poil long · Tricolore · Mâle · 3 ans ». */
export function dogInfos(d) {
  return [optionLabel(DOG_BREEDS, d.race), majuscule(d.color?.trim()), optionLabel(DOG_SEX, d.sex), ageLabel(d.birthDate)].filter(Boolean).join(' · ')
}

/** Photo d'un chien, ou un fond bleu avec une patte s'il n'en a pas. */
function Photo({ media, dog, sizes, className = '', eager = false }) {
  if (!media) {
    return (
      <div className={`flex items-center justify-center bg-voile text-bleu ${className}`} aria-hidden="true">
        <IconePatte taille={72} />
      </div>
    )
  }
  return (
    <img {...imageProps(media, sizes)} alt={media.alt || `Photo de ${dog.title}`} loading={eager ? 'eager' : 'lazy'}
      className={`object-cover ${className}`} />
  )
}

/** Carte d'un chien dans une liste. */
export function DogCard({ dog, media, href, niveau = 3, bordure = false }) {
  const Titre = `h${niveau}`
  const auxSoins = dog.dogStatus === 'adopte' || dog.dogStatus === 'disparu'
  return (
    <article className={`flex min-w-0 flex-col overflow-hidden rounded-3xl bg-white ${bordure ? 'border-2 border-voile' : ''}`}>
      <div className="relative">
        <Photo media={media} dog={dog} sizes="(min-width: 1240px) 400px, (min-width: 601px) 50vw, 100vw" className="aspect-[4/3] w-full" />
        <DogBadge status={dog.dogStatus} className="absolute top-4 left-4" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-[26px] tab:p-8">
        <Titre className="m-0 text-[30px] leading-[1.1] font-extrabold text-marine">{dog.title}</Titre>
        {dogInfos(dog) && <p className="m-0 text-[18px] leading-normal">{dogInfos(dog)}</p>}
        {dog.location && !auxSoins && <p className="m-0 font-bold text-bleu">{dog.location}</p>}
        {dog.dogStatus === 'adopte' && dateFr(dog.adoptedAt) && <p className="m-0 font-bold text-succes">Adopté le {dateFr(dog.adoptedAt)}</p>}
        {dog.character && <p className="m-0 mt-1">{dog.character}</p>}
        <div className="mt-auto pt-4">
          <Bouton href={href} className="w-full !min-h-[58px] !px-7 !py-4">
            {auxSoins ? 'Lire son histoire' : `Découvrir ${dog.title}`}
          </Bouton>
        </div>
      </div>
    </article>
  )
}

/** Grande carte « mise en avant » (bloc « Liste de chiens », maquette « Archi »). */
export function DogFeature({ dog, media, href, niveau = 3 }) {
  const Titre = `h${niveau}`
  const auxSoins = dog.dogStatus === 'adopte' || dog.dogStatus === 'disparu'
  return (
    <article className="flex min-w-0 flex-[2_1_600px] flex-wrap overflow-hidden rounded-3xl bg-white">
      <div className="relative min-h-[280px] min-w-0 flex-[1_1_280px] tab:min-h-[340px]">
        <Photo media={media} dog={dog} sizes="(min-width: 1240px) 420px, (min-width: 601px) 50vw, 100vw" className="absolute inset-0 size-full" />
        <DogBadge status={dog.dogStatus} className="absolute top-4 left-4" />
      </div>
      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-2.5 p-[26px] tab:p-9">
        <Titre className="m-0 text-[32px] leading-[1.1] font-extrabold text-marine tab:text-[40px]">{dog.title}</Titre>
        {dogInfos(dog) && <p className="m-0">{dogInfos(dog)}</p>}
        {dog.location && !auxSoins && <p className="m-0 font-bold text-bleu">{dog.location}</p>}
        {dog.character && <p className="m-0 mt-2">{dog.character}</p>}
        <Bouton href={href} className="mt-4 self-start !min-h-[58px] !px-7 !py-4">{auxSoins ? 'Lire son histoire' : `Découvrir ${dog.title}`}</Bouton>
      </div>
    </article>
  )
}

/** Une ligne « Avec les chats : Oui ». */
function Compat({ label, value }) {
  const txt = (optionLabel(COMPATIBILITE, value) || 'À tester').replace(' / on ne sait pas', '')
  const style = value === 'oui' ? 'text-succes' : value === 'non' ? 'text-danger' : 'text-discret'
  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b-2 border-voile py-3.5 last:border-0">
      <dt>{label}</dt>
      <dd className={`m-0 flex items-center gap-2 font-extrabold ${style}`}>
        {value === 'oui' && <IconeCoche taille={20} />}{value === 'non' && <IconeFermer taille={20} />}{txt}
      </dd>
    </div>
  )
}

/** Galerie de la fiche : grande photo + vignettes, flèches pour passer d'une photo à l'autre. */
function Galerie({ photos, dog }) {
  const [index, setIndex] = useState(0)
  const photo = photos[index]
  const aller = (i) => setIndex((i + photos.length) % photos.length)
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="relative overflow-hidden rounded-3xl bg-voile">
        <Photo media={photo} dog={dog} eager sizes="(min-width: 1240px) 640px, (min-width: 901px) 55vw, 100vw" className="aspect-[4/3] w-full" />
        <DogBadge status={dog.dogStatus} className="absolute top-4 left-4" />
        {photos.length > 1 && (
          <div className="absolute right-4 bottom-4 flex items-center gap-2">
            <button type="button" onClick={() => aller(index - 1)} aria-label="Photo précédente"
              className="flex size-14 cursor-pointer items-center justify-center rounded-full bg-white text-marine shadow-[0_6px_18px_rgba(11,52,71,0.2)] hover:bg-ciel"><IconeGauche /></button>
            <span className="rounded-full bg-white px-4 py-2 text-[17px] font-bold text-marine" aria-live="polite">{index + 1} / {photos.length}</span>
            <button type="button" onClick={() => aller(index + 1)} aria-label="Photo suivante"
              className="flex size-14 cursor-pointer items-center justify-center rounded-full bg-white text-marine shadow-[0_6px_18px_rgba(11,52,71,0.2)] hover:bg-ciel"><IconeDroite /></button>
          </div>
        )}
      </div>
      {photos.length > 1 && (
        <ul className="m-0 grid list-none grid-cols-4 gap-2.5 p-0 tab:grid-cols-5" aria-label="Toutes les photos">
          {photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" onClick={() => setIndex(i)} aria-label={`Voir la photo ${i + 1} sur ${photos.length}`} aria-pressed={i === index}
                className={`block w-full cursor-pointer overflow-hidden rounded-2xl border-4 p-0 ${i === index ? 'border-bleu' : 'border-transparent hover:border-voile'}`}>
                <img src={mediaUrl(p.keyThumb)} alt="" loading="lazy" className="aspect-square w-full object-cover" style={{ objectPosition: focalPosition(p) }} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Carte « Il vous intéresse ? Appelez-nous ». */
function CarteContact({ dog }) {
  const { site } = useSite()
  const tels = [site.phone1, site.phone2].filter(Boolean)
  return (
    <div className="flex flex-col gap-3.5 rounded-3xl bg-white p-[26px] tab:p-9">
      <h2 className="m-0 text-[26px] leading-tight font-extrabold text-marine">{dog.title} vous intéresse ?</h2>
      <p className="m-0">Appelez-nous : nous vous parlerons de {dog.sex === 'femelle' ? 'elle' : 'lui'} et de l’adoption, sans engagement.</p>
      {tels[0] && <Bouton href={telHref(tels[0])} fleche={false} icone={<IconeTelephone />} className="ordi:w-full">Appeler le {tels[0]}</Bouton>}
      {tels[1] && <p className="m-0">ou au <a href={telHref(tels[1])} className="font-extrabold whitespace-nowrap no-underline">{tels[1]}</a></p>}
      {site.email && (
        <p className="m-0 flex items-center gap-2.5 [overflow-wrap:anywhere]">
          <IconeMail className="text-bleu" />
          <span>Par email : <a href={`mailto:${site.email}?subject=${encodeURIComponent(`Adoption de ${dog.title}`)}`} className="font-bold underline underline-offset-4">{site.email}</a></span>
        </p>
      )}
    </div>
  )
}

/** Fiche complète d'un chien. */
export function DogView({ dog, medias }) {
  const photos = [dog.cover, ...(dog.gallery ?? [])].map((id) => medias[id]).filter(Boolean)
  const auxSoins = dog.dogStatus === 'adopte' || dog.dogStatus === 'disparu'
  const histoire = dog.body && !isDocEmpty(dog.body)
  const sante = [dog.sterilized && 'Stérilisé(e)', dog.identified && 'Identifié(e) par puce', dog.vaccinated && 'Vaccins à jour'].filter(Boolean)
  const elle = dog.sex === 'femelle'

  return (
    <article>
      <div className="bg-ciel">
        <div className={`${CONTENEUR} grid items-start gap-10 pt-8 pb-10 tab:pb-14 ordi:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] ordi:gap-14 ordi:pb-16`}>
          <Galerie photos={photos} dog={dog} />
          <div className="flex min-w-0 flex-col gap-4">
            <h1 className="m-0 text-[42px] leading-[1.05] font-extrabold tracking-[-0.01em] text-marine tab:text-[60px]">{dog.title}</h1>
            {dogInfos(dog) && <p className="m-0 text-[20px]">{dogInfos(dog)}</p>}
            {dog.location && !auxSoins && <p className="m-0 text-[20px] font-bold text-bleu">{dog.location}</p>}
            {dog.dogStatus === 'adopte' && dateFr(dog.adoptedAt) && (
              <p className="m-0 text-[20px] font-bold text-succes">{elle ? 'Adoptée' : 'Adopté'} le {dateFr(dog.adoptedAt)}</p>
            )}
            {dog.character && (
              <p className="m-0 font-serif text-[26px] leading-snug text-marine italic">« {dog.character} »</p>
            )}
            {!auxSoins && <div className="mt-2"><CarteContact dog={dog} /></div>}
          </div>
        </div>
      </div>

      <div className={`${CONTENEUR} grid items-start gap-12 py-12 tab:py-16 ordi:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] ordi:py-[88px]`}>
        <div className="flex min-w-0 flex-col gap-10">
          {histoire && (
            <section className="flex flex-col gap-4">
              <p className="m-0 text-[16px] font-extrabold tracking-[0.14em] text-bleu uppercase">{auxSoins ? 'En souvenir' : 'Son histoire'}</p>
              <h2 className="m-0 text-[31px] leading-[1.2] font-extrabold text-marine tab:text-[40px] tab:leading-[1.12]">
                {auxSoins ? `L’histoire de ${dog.title}` : `Faites connaissance avec ${dog.title}`}
              </h2>
              <RichText doc={dog.body} />
            </section>
          )}
          {dog.needs && !auxSoins && (
            <section className="flex flex-col gap-3 rounded-[22px] bg-pale p-[26px] tab:p-9">
              <h2 className="m-0 text-[28px] font-extrabold text-marine">La famille idéale</h2>
              <p className="m-0 text-[20px]">{dog.needs}</p>
            </section>
          )}
          {!histoire && !dog.needs && (
            <p className="m-0 text-[20px]">Pour en savoir plus sur {dog.title}, appelez-nous : les bénévoles qui {elle ? 'la' : 'le'} connaissent vous répondront.</p>
          )}
        </div>
        <aside className="flex min-w-0 flex-col gap-6" aria-label={`En bref : ${dog.title}`}>
          <section className="rounded-[22px] border-2 border-voile p-[26px] tab:p-8">
            <h2 className="m-0 mb-1 text-[26px] font-extrabold text-marine">Son caractère</h2>
            <dl className="m-0">
              <Compat label="Avec les chiens" value={dog.okDogs} />
              <Compat label="Avec les chats" value={dog.okCats} />
              <Compat label="Avec les enfants" value={dog.okKids} />
            </dl>
          </section>
          {(sante.length > 0 || dog.health) && (
            <section className="rounded-[22px] border-2 border-voile p-[26px] tab:p-8">
              <h2 className="m-0 mb-3 text-[26px] font-extrabold text-marine">Sa santé</h2>
              {sante.length > 0 && (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {sante.map((s) => <li key={s} className="flex items-center gap-3"><IconeCoche className="text-succes" />{s}</li>)}
                </ul>
              )}
              {dog.health && <p className="m-0 mt-3">{dog.health}</p>}
            </section>
          )}
        </aside>
      </div>
    </article>
  )
}
