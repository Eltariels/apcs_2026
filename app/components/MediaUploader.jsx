import { useRef, useState } from 'react'
import { useRevalidator } from 'react-router'
import { uploadImage } from '~/lib/image.client.js'

/**
 * Zone d'envoi d'images (glisser-déposer ou bouton).
 * Les images sont redimensionnées dans le navigateur puis envoyées une par une.
 * @param {{ replaceId?: string, label?: string, compact?: boolean }} props
 */
export function MediaUploader({ replaceId, label, compact = false }) {
  const input = useRef(null)
  const revalidator = useRevalidator()
  const [survol, setSurvol] = useState(false)
  const [fichiers, setFichiers] = useState(/** @type {{ nom: string, etat: 'attente'|'envoi'|'ok'|'erreur', message?: string }[]} */ ([]))
  const enCours = fichiers.some((f) => f.etat === 'attente' || f.etat === 'envoi')

  async function envoyer(liste) {
    const files = [...liste].slice(0, replaceId ? 1 : 30)
    if (!files.length) return
    setFichiers(files.map((f) => ({ nom: f.name, etat: 'attente' })))
    for (let i = 0; i < files.length; i++) {
      setFichiers((prev) => prev.map((f, j) => (j === i ? { ...f, etat: 'envoi' } : f)))
      try {
        await uploadImage(files[i], { replaceId })
        setFichiers((prev) => prev.map((f, j) => (j === i ? { ...f, etat: 'ok' } : f)))
      } catch (e) {
        setFichiers((prev) => prev.map((f, j) => (j === i ? { ...f, etat: 'erreur', message: e.message } : f)))
      }
    }
    revalidator.revalidate()
    if (input.current) input.current.value = ''
  }

  const icone = { attente: '·', envoi: '…', ok: '✓', erreur: '✕' }
  const couleur = { attente: 'text-discret', envoi: 'text-bleu', ok: 'text-succes', erreur: 'text-danger' }

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setSurvol(true) }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => { e.preventDefault(); setSurvol(false); if (!enCours) envoyer(e.dataTransfer.files) }}
        className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed text-center transition-colors ${compact ? 'p-5' : 'p-10'} ${survol ? 'border-bleu bg-ciel' : 'border-bordure bg-white'}`}
      >
        {!compact && <p className="text-lg font-bold text-marine">Glissez vos photos ici</p>}
        {!compact && <p className="text-discret">ou</p>}
        <button
          type="button"
          disabled={enCours}
          onClick={() => input.current?.click()}
          className="min-h-12 rounded-full bg-bleu px-6 font-bold text-white hover:bg-marine disabled:opacity-60"
        >
          {enCours ? 'Envoi en cours…' : (label ?? (replaceId ? 'Choisir la nouvelle image' : 'Choisir des photos'))}
        </button>
        <input ref={input} type="file" accept="image/*" multiple={!replaceId} hidden onChange={(e) => envoyer(e.target.files ?? [])} />
        {!compact && <p className="text-sm text-discret">JPG, PNG ou WebP. Les photos sont automatiquement redimensionnées et allégées.</p>}
      </div>

      {fichiers.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1.5" aria-live="polite">
          {fichiers.map((f, i) => (
            <li key={i} className={`flex gap-2 text-sm ${couleur[f.etat]}`}>
              <span aria-hidden="true" className="w-4 font-bold">{icone[f.etat]}</span>
              <span className="font-semibold text-encre">{f.nom}</span>
              <span>{f.etat === 'envoi' ? 'traitement et envoi…' : f.etat === 'ok' ? 'envoyée' : f.etat === 'erreur' ? f.message : 'en attente'}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
