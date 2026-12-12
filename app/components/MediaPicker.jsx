import { useEffect, useRef, useState } from 'react'
import { focalPosition, mediaUrl } from '~/lib/format.js'
import { MediaUploader } from './MediaUploader.jsx'

/** Signale une modification au formulaire (alerte « non enregistré », sauvegarde auto). */
function signaler(el) {
  queueMicrotask(() => el?.dispatchEvent(new Event('change', { bubbles: true })))
}

/** Fenêtre de la médiathèque, ouverte/fermée par `ouvert`. */
function Fenetre({ ouvert, onFermer, children }) {
  const dialog = useRef(/** @type {HTMLDialogElement | null} */ (null))
  useEffect(() => {
    if (ouvert) dialog.current?.showModal()
    else dialog.current?.close()
  }, [ouvert])
  return (
    <dialog ref={dialog} onClose={onFermer} className="m-auto w-[min(960px,94vw)] rounded-2xl p-0 backdrop:bg-black/50">
      {ouvert && children}
    </dialog>
  )
}

/**
 * Champ « image » : choisir une photo de la médiathèque ou en envoyer une nouvelle.
 * Le formulaire reçoit l'identifiant de l'image dans `name`,
 * ou `onChange(image)` est appelé (dans un bloc de page).
 * @param {{ name?: string, label: string, hint?: string, value?: any, error?: string, peutEnvoyer?: boolean,
 *   required?: boolean, onChange?: (media: any) => void }} props
 */
export function MediaPicker({ name, label, hint, value = null, error, peutEnvoyer = true, required = false, onChange }) {
  const [media, setMedia] = useState(value)
  const [ouvert, setOuvert] = useState(false)
  const zone = useRef(/** @type {HTMLDivElement | null} */ (null))

  function choisir(m) {
    setMedia(m)
    setOuvert(false)
    onChange?.(m)
    signaler(zone.current)
  }

  return (
    <div ref={zone} className="flex flex-col gap-2">
      <span className="font-bold">{label}{required && <span className="font-normal text-discret"> (obligatoire pour publier)</span>}</span>
      {name && <input type="hidden" name={name} value={media?.id ?? ''} />}
      {media ? (
        <div className={`flex flex-wrap items-center gap-4 rounded-xl border-2 bg-white p-3 ${error ? 'border-danger' : 'border-bordure'}`}>
          <img src={mediaUrl(media.keyThumb)} alt="" className="size-24 rounded-lg object-cover" style={{ objectPosition: focalPosition(media) }} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{media.title || media.originalName}</p>
            {!media.alt && <p className="text-sm font-semibold text-alerte">Texte alternatif manquant</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setOuvert(true)} className="min-h-11 rounded-full border-2 border-marine px-4 font-bold text-marine hover:bg-ciel">Changer</button>
            <button type="button" onClick={() => choisir(null)} className="min-h-11 rounded-full px-3 font-bold text-danger underline underline-offset-4">Retirer</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOuvert(true)}
          className={`flex min-h-24 items-center justify-center rounded-xl border-2 border-dashed bg-white font-bold text-bleu hover:border-bleu ${error ? 'border-danger' : 'border-bordure'}`}>
          + Choisir une image
        </button>
      )}
      {hint && !error && <p className="text-sm text-discret">{hint}</p>}
      {error && <p className="font-semibold text-danger">{error}</p>}

      <Fenetre ouvert={ouvert} onFermer={() => setOuvert(false)}>
        <Bibliotheque onChoisir={choisir} onFermer={() => setOuvert(false)} peutEnvoyer={peutEnvoyer} />
      </Fenetre>
    </div>
  )
}

/**
 * Champ « galerie » : plusieurs photos, dans l'ordre choisi.
 * Le formulaire reçoit un champ caché `name` par photo (dans l'ordre),
 * ou `onChange(photos)` est appelé (dans un bloc de page).
 * @param {{ name?: string, label: string, hint?: string, value?: any[], max?: number, peutEnvoyer?: boolean,
 *   error?: string, onChange?: (photos: any[]) => void }} props
 */
export function GalleryPicker({ name, label, hint, value = [], max = 20, peutEnvoyer = true, error, onChange }) {
  const [photos, setPhotos] = useState(value)
  const [ouvert, setOuvert] = useState(false)
  const zone = useRef(/** @type {HTMLDivElement | null} */ (null))

  // Prévient le parent après chaque changement (pas au premier affichage).
  const premier = useRef(true)
  const rappel = useRef(onChange)
  rappel.current = onChange
  useEffect(() => {
    if (premier.current) { premier.current = false; return }
    rappel.current?.(photos)
  }, [photos])

  // Mises à jour « fonctionnelles » : plusieurs clics rapides (ou plusieurs photos envoyées
  // d'un coup) s'ajoutent bien les uns aux autres au lieu de s'écraser.
  function maj(calcul) {
    setPhotos(calcul)
    signaler(zone.current)
  }
  const ajouter = (m) => maj((prev) => (prev.some((p) => p.id === m.id) || prev.length >= max ? prev : [...prev, m]))
  const retirer = (i) => maj((prev) => prev.filter((_, j) => j !== i))
  const deplacer = (i, d) => maj((prev) => {
    const j = i + d
    if (j < 0 || j >= prev.length) return prev
    const copie = [...prev];
    [copie[i], copie[j]] = [copie[j], copie[i]]
    return copie
  })

  return (
    <div ref={zone} className="flex flex-col gap-2">
      <span className="font-bold">{label} <span className="font-normal text-discret">({photos.length}/{max})</span></span>
      {name && photos.map((p) => <input key={p.id} type="hidden" name={name} value={p.id} />)}
      {photos.length > 0 && (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="overflow-hidden rounded-xl border-2 border-bordure bg-white">
              <img src={mediaUrl(p.keyThumb)} alt={p.alt || p.title || ''} className="aspect-square w-full object-cover" style={{ objectPosition: focalPosition(p) }} />
              {/* Sur une vignette étroite, « Retirer » passe sous les flèches. */}
              <div className="flex flex-wrap items-center justify-between gap-1 p-1.5">
                <button type="button" onClick={() => deplacer(i, -1)} disabled={i === 0} aria-label={`Déplacer la photo ${i + 1} vers la gauche`}
                  className="min-h-10 min-w-10 rounded-lg font-bold text-marine hover:bg-ciel disabled:opacity-30">←</button>
                <button type="button" onClick={() => retirer(i)} aria-label={`Retirer la photo ${i + 1}`}
                  className="order-last min-h-10 grow basis-full rounded-lg px-2 text-sm font-bold text-danger hover:bg-danger-fond min-[30rem]:order-none min-[30rem]:basis-auto min-[30rem]:grow-0">Retirer</button>
                <button type="button" onClick={() => deplacer(i, 1)} disabled={i === photos.length - 1} aria-label={`Déplacer la photo ${i + 1} vers la droite`}
                  className="min-h-10 min-w-10 rounded-lg font-bold text-marine hover:bg-ciel disabled:opacity-30">→</button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {photos.length < max && (
        <button type="button" onClick={() => setOuvert(true)}
          className="flex min-h-20 items-center justify-center rounded-xl border-2 border-dashed border-bordure bg-white font-bold text-bleu hover:border-bleu">
          + Ajouter des photos
        </button>
      )}
      {hint && !error && <p className="text-sm text-discret">{hint}</p>}
      {error && <p className="font-semibold text-danger">{error}</p>}

      <Fenetre ouvert={ouvert} onFermer={() => setOuvert(false)}>
        <Bibliotheque multiple dejaChoisies={photos.map((p) => p.id)} onChoisir={ajouter} onFermer={() => setOuvert(false)} peutEnvoyer={peutEnvoyer} />
      </Fenetre>
    </div>
  )
}

/**
 * Contenu de la fenêtre : recherche, grille d'images, envoi de nouvelles photos.
 * En mode `multiple`, chaque clic ajoute une photo et la fenêtre reste ouverte.
 */
function Bibliotheque({ onChoisir, onFermer, peutEnvoyer, multiple = false, dejaChoisies = [] }) {
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [res, setRes] = useState({ items: [], plus: false, chargement: true })

  useEffect(() => {
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      setRes((r) => ({ ...r, chargement: true }))
      const r = await fetch(`/admin/medias/choisir?q=${encodeURIComponent(q)}&page=${page}`, { signal: ctrl.signal }).then((x) => x.json()).catch(() => null)
      if (r) setRes({ ...r, chargement: false })
    }, 250)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [q, page])

  async function apresEnvoi(id) {
    const r = await fetch(`/admin/medias/choisir?id=${id}`).then((x) => x.json()).catch(() => null)
    if (r?.items?.[0]) onChoisir(r.items[0])
  }

  return (
    <div className="flex max-h-[88vh] flex-col">
      <div className="flex items-center justify-between gap-4 border-b border-bordure px-6 py-4">
        <h2 className="text-xl font-extrabold text-marine">{multiple ? 'Ajouter des photos' : 'Choisir une image'}</h2>
        <button type="button" onClick={onFermer}
          className={multiple ? 'min-h-11 rounded-full bg-bleu px-5 font-bold text-white' : 'min-h-11 rounded-full px-4 font-bold text-bleu underline underline-offset-4'}>
          {multiple ? 'Terminé' : 'Fermer'}
        </button>
      </div>
      <div className="overflow-y-auto px-6 py-5">
        {peutEnvoyer && (
          <div className="mb-5">
            <MediaUploader compact multiple={multiple} label={multiple ? 'Envoyer de nouvelles photos' : 'Envoyer une nouvelle photo'} onUploaded={apresEnvoi} />
          </div>
        )}
        {multiple && <p className="mb-3 text-sm text-discret">Cliquez sur les photos à ajouter, puis sur « Terminé ».</p>}
        <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Rechercher une image…" aria-label="Rechercher une image"
          className="mb-4 min-h-12 w-full rounded-xl border-2 border-bordure px-4" />
        {!res.chargement && res.items.length === 0 && <p className="text-discret">Aucune image.</p>}
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {res.items.map((m) => {
            const deja = dejaChoisies.includes(m.id)
            return (
              <li key={m.id}>
                <button type="button" onClick={() => !deja && onChoisir(m)} aria-pressed={multiple ? deja : undefined}
                  className={`relative block w-full overflow-hidden rounded-xl border-2 text-left ${deja ? 'border-succes' : 'border-bordure hover:border-bleu focus:border-bleu'}`}>
                  <img src={mediaUrl(m.keyThumb)} alt="" loading="lazy" className={`aspect-square w-full object-cover ${deja ? 'opacity-60' : ''}`} style={{ objectPosition: focalPosition(m) }} />
                  {deja && <span className="absolute top-2 right-2 rounded-full bg-succes px-2 py-0.5 text-xs font-bold text-white">Ajoutée</span>}
                  <span className="block truncate px-2 py-1.5 text-sm font-semibold">{m.title || m.originalName}</span>
                </button>
              </li>
            )
          })}
        </ul>
        {(page > 1 || res.plus) && (
          <div className="mt-4 flex justify-center gap-4">
            {page > 1 && <button type="button" onClick={() => setPage(page - 1)} className="font-bold text-bleu underline underline-offset-4">← Précédentes</button>}
            {res.plus && <button type="button" onClick={() => setPage(page + 1)} className="font-bold text-bleu underline underline-offset-4">Suivantes →</button>}
          </div>
        )}
      </div>
    </div>
  )
}
