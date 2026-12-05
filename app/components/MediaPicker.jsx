import { useEffect, useRef, useState } from 'react'
import { focalPosition, mediaUrl } from '~/lib/format.js'
import { MediaUploader } from './MediaUploader.jsx'

/**
 * Champ « image » d'un formulaire : choisir une photo de la médiathèque
 * ou en envoyer une nouvelle, sans quitter la page.
 * Le formulaire reçoit l'identifiant de l'image dans `name`.
 *
 * @param {{ name: string, label: string, hint?: string, value?: any, onChange?: (media: any) => void,
 *   peutEnvoyer?: boolean }} props
 */
export function MediaPicker({ name, label, hint, value = null, onChange, peutEnvoyer = true }) {
  const [media, setMedia] = useState(value)
  const [ouvert, setOuvert] = useState(false)
  const dialog = useRef(/** @type {HTMLDialogElement | null} */ (null))
  const hidden = useRef(/** @type {HTMLInputElement | null} */ (null))

  useEffect(() => {
    if (ouvert) dialog.current?.showModal()
    else dialog.current?.close()
  }, [ouvert])

  function choisir(m) {
    setMedia(m)
    onChange?.(m)
    setOuvert(false)
    // Signale la modification au formulaire (alerte « non enregistré », sauvegarde auto).
    queueMicrotask(() => hidden.current?.dispatchEvent(new Event('change', { bubbles: true })))
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="font-bold">{label}</span>
      <input ref={hidden} type="hidden" name={name} value={media?.id ?? ''} />
      {media ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border-2 border-bordure bg-white p-3">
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
          className="flex min-h-24 items-center justify-center rounded-xl border-2 border-dashed border-bordure bg-white font-bold text-bleu hover:border-bleu">
          + Choisir une image
        </button>
      )}
      {hint && <p className="text-sm text-discret">{hint}</p>}

      <dialog ref={dialog} onClose={() => setOuvert(false)} className="m-auto w-[min(960px,94vw)] rounded-2xl p-0 backdrop:bg-black/50">
        {ouvert && <Bibliotheque onChoisir={choisir} onFermer={() => setOuvert(false)} peutEnvoyer={peutEnvoyer} />}
      </dialog>
    </div>
  )
}

function Bibliotheque({ onChoisir, onFermer, peutEnvoyer }) {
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
        <h2 className="text-xl font-extrabold text-marine">Choisir une image</h2>
        <button type="button" onClick={onFermer} className="min-h-11 rounded-full px-4 font-bold text-bleu underline underline-offset-4">Fermer</button>
      </div>
      <div className="overflow-y-auto px-6 py-5">
        {peutEnvoyer && <div className="mb-5"><MediaUploader compact multiple={false} label="Envoyer une nouvelle photo" onUploaded={apresEnvoi} /></div>}
        <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Rechercher une image…" aria-label="Rechercher une image"
          className="mb-4 min-h-12 w-full rounded-xl border-2 border-bordure px-4" />
        {!res.chargement && res.items.length === 0 && <p className="text-discret">Aucune image.</p>}
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
          {res.items.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => onChoisir(m)} className="block w-full overflow-hidden rounded-xl border-2 border-bordure text-left hover:border-bleu focus:border-bleu">
                <img src={mediaUrl(m.keyThumb)} alt="" loading="lazy" className="aspect-square w-full object-cover" style={{ objectPosition: focalPosition(m) }} />
                <span className="block truncate px-2 py-1.5 text-sm font-semibold">{m.title || m.originalName}</span>
              </button>
            </li>
          ))}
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
