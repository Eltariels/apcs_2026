import { useEffect, useRef, useState } from 'react'
import { allBlockTypes, getBlockType } from '~/content/blocks.js'
import { blockId, emptyValues } from '~/content/fields.js'
import { docToText, truncate } from '~/content/richtext.js'
import { Champ } from './Champ.jsx'

// Éditeur de page en blocs : on empile des blocs (titre, texte, image, bouton…),
// on les déplace, on les duplique. Le tout est envoyé au serveur en JSON dans `name`.

/** Petit résumé d'un bloc replié. */
function resumeBloc(def, b) {
  for (const f of def.fields) {
    const v = b[f.name]
    if (f.type === 'richtext') { const t = truncate(docToText(v), 90); if (t) return t }
    else if ((f.type === 'text' || f.type === 'textarea') && v) return truncate(String(v), 90)
  }
  return ''
}

/**
 * @param {{ name: string, label: string, value: any[], medias?: Record<string, any>, error?: string,
 *   peutEnvoyer?: boolean, pluginsActifs?: string[] }} props
 */
export function BlocksEditor({ name, label, value, medias = {}, error, peutEnvoyer = true, pluginsActifs = [] }) {
  const [blocs, setBlocs] = useState(() => value ?? [])
  const [connues, setConnues] = useState(medias) // images affichables (y compris celles choisies à l'instant)
  const [replies, setReplies] = useState(() => new Set())
  const [choix, setChoix] = useState(/** @type {number | null} */ (null)) // position où ajouter un bloc
  const [aFocaliser, setAFocaliser] = useState(/** @type {string | null} */ (null))
  const zone = useRef(/** @type {HTMLDivElement | null} */ (null))

  const disponibles = allBlockTypes().filter((d) => !d.plugin || pluginsActifs.includes(d.plugin))

  /** Prévient le formulaire d'une modification (alerte « non enregistré », sauvegarde auto). */
  const signaler = () => queueMicrotask(() => zone.current?.dispatchEvent(new Event('change', { bubbles: true })))

  function maj(calcul) {
    setBlocs(calcul)
    signaler()
  }
  const changerChamp = (id, champ, v, media) => {
    if (media) setConnues((c) => ({ ...c, ...(Array.isArray(media) ? Object.fromEntries(media.map((m) => [m.id, m])) : { [media.id]: media }) }))
    setBlocs((liste) => liste.map((b) => (b.id === id ? { ...b, [champ]: v } : b)))
  }
  const ajouter = (type, position) => {
    const def = getBlockType(type)
    const nouveau = { id: blockId(), type, ...emptyValues(def.fields) }
    maj((liste) => [...liste.slice(0, position), nouveau, ...liste.slice(position)])
    setChoix(null)
    setAFocaliser(nouveau.id)
  }
  const deplacer = (i, d) => {
    const j = i + d
    maj((liste) => {
      if (j < 0 || j >= liste.length) return liste
      const copie = [...liste];
      [copie[i], copie[j]] = [copie[j], copie[i]]
      return copie
    })
  }
  const dupliquer = (i) => maj((liste) => [...liste.slice(0, i + 1), { ...structuredClone(liste[i]), id: blockId() }, ...liste.slice(i + 1)])
  const supprimer = (i) => {
    const def = getBlockType(blocs[i].type)
    if (!confirm(`Supprimer le bloc « ${def?.label ?? 'bloc'} » ?`)) return
    maj((liste) => liste.filter((_, j) => j !== i))
  }
  const basculer = (id) => setReplies((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })

  // Après un ajout : on fait défiler jusqu'au nouveau bloc et on place le curseur dedans.
  useEffect(() => {
    if (!aFocaliser) return
    const el = document.getElementById(`bloc-${aFocaliser}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el?.querySelector('input:not([type=hidden]), textarea, select, [contenteditable=true], button.choisir')?.focus({ preventScroll: true })
    setAFocaliser(null)
  }, [aFocaliser, blocs])

  const boutonAjout = (position, gros = false) => (
    <button type="button" onClick={() => setChoix(position)}
      className={gros
        ? 'flex min-h-16 w-full items-center justify-center rounded-2xl border-2 border-dashed border-bleu/50 bg-white text-lg font-bold text-bleu hover:border-bleu hover:bg-ciel'
        : 'mx-auto flex min-h-10 items-center rounded-full px-4 text-sm font-bold text-bleu underline-offset-4 hover:underline'}>
      + Ajouter un bloc{gros ? '' : ' ici'}
    </button>
  )

  return (
    <div ref={zone} className="flex flex-col gap-3">
      <input type="hidden" name={name} value={JSON.stringify(blocs)} />
      <div>
        <span className="font-bold">{label}</span>
        <p className="text-sm text-discret">La page est faite de blocs, affichés dans cet ordre. Ajoutez-en, déplacez-les avec ↑ et ↓.</p>
      </div>
      {error && <p role="alert" className="rounded-xl bg-danger-fond px-4 py-3 font-semibold text-danger">{error}</p>}

      {blocs.length === 0 && <p className="rounded-xl bg-fond px-5 py-6 text-center text-discret">La page est vide pour l’instant.</p>}

      <ol className="flex flex-col gap-1">
        {blocs.map((b, i) => {
          const def = getBlockType(b.type)
          const replie = replies.has(b.id)
          const inactif = def?.plugin && !pluginsActifs.includes(def.plugin)
          return (
            <li key={b.id} id={`bloc-${b.id}`} className="flex flex-col gap-1">
              {i > 0 && boutonAjout(i)}
              <section aria-label={`Bloc ${i + 1} : ${def?.label ?? 'inconnu'}`} className="rounded-2xl border-2 border-bordure bg-white">
                <header className="flex flex-wrap items-center gap-2 border-b border-bordure bg-fond px-4 py-2">
                  <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-white text-lg font-bold text-marine">{def?.icone ?? '?'}</span>
                  <span className="mr-auto font-bold text-marine">{i + 1}. {def?.label ?? 'Bloc inconnu'}
                    {inactif && <span className="ml-2 text-sm font-semibold text-alerte">(extension désactivée : non affiché sur le site)</span>}
                  </span>
                  <button type="button" onClick={() => deplacer(i, -1)} disabled={i === 0} aria-label={`Monter le bloc ${i + 1}`} title="Monter"
                    className="min-h-10 min-w-10 rounded-lg bg-white font-bold text-marine hover:bg-ciel disabled:opacity-30">↑</button>
                  <button type="button" onClick={() => deplacer(i, 1)} disabled={i === blocs.length - 1} aria-label={`Descendre le bloc ${i + 1}`} title="Descendre"
                    className="min-h-10 min-w-10 rounded-lg bg-white font-bold text-marine hover:bg-ciel disabled:opacity-30">↓</button>
                  <button type="button" onClick={() => basculer(b.id)} aria-expanded={!replie}
                    className="min-h-10 rounded-lg bg-white px-3 text-sm font-semibold text-marine hover:bg-ciel">{replie ? 'Déplier' : 'Replier'}</button>
                  <button type="button" onClick={() => dupliquer(i)} className="min-h-10 rounded-lg bg-white px-3 text-sm font-semibold text-marine hover:bg-ciel">Dupliquer</button>
                  <button type="button" onClick={() => supprimer(i)} className="min-h-10 rounded-lg bg-white px-3 text-sm font-semibold text-danger hover:bg-danger-fond">Supprimer</button>
                </header>
                {replie ? (
                  <p className="px-5 py-3 text-discret">{def ? resumeBloc(def, b) || '…' : ''}</p>
                ) : def && def.fields.length > 0 ? (
                  <div className="flex flex-col gap-5 p-5">
                    {def.fields.map((f) => (
                      <Champ key={f.name} f={f} id={`${b.id}-${f.name}`} value={b[f.name]} medias={connues} peutEnvoyer={peutEnvoyer} compact
                        onChange={(v, media) => { changerChamp(b.id, f.name, v, media); signaler() }} />
                    ))}
                  </div>
                ) : (
                  <p className="px-5 py-3 text-discret">{def ? def.description : 'Ce bloc vient d’une extension qui n’est plus installée : il ne sera pas affiché.'}</p>
                )}
              </section>
            </li>
          )
        })}
      </ol>

      {boutonAjout(blocs.length, true)}

      {choix !== null && (
        <ChoixBloc disponibles={disponibles} onChoisir={(type) => ajouter(type, choix)} onFermer={() => setChoix(null)} />
      )}
    </div>
  )
}

/** Fenêtre « Quel bloc ajouter ? ». */
function ChoixBloc({ disponibles, onChoisir, onFermer }) {
  const dialog = useRef(/** @type {HTMLDialogElement | null} */ (null))
  useEffect(() => { dialog.current?.showModal() }, [])
  return (
    <dialog ref={dialog} onClose={onFermer} aria-labelledby="choix-bloc-titre" className="m-auto w-[min(860px,94vw)] rounded-2xl p-0 backdrop:bg-black/50">
      <div className="flex max-h-[88vh] flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-bordure px-6 py-4">
          <h2 id="choix-bloc-titre" className="text-xl font-extrabold text-marine">Quel bloc ajouter ?</h2>
          <button type="button" onClick={() => dialog.current?.close()} className="min-h-11 rounded-full px-4 font-bold text-bleu underline underline-offset-4">Fermer</button>
        </div>
        <div className="flex flex-col gap-6 overflow-y-auto p-6">
          {[
            ['Grandes sections (toute la largeur de la page)', disponibles.filter((d) => d.section)],
            ['Contenu de la page (titres, textes, photos…)', disponibles.filter((d) => !d.section)],
          ].filter(([, liste]) => liste.length).map(([titre, liste]) => (
            <section key={titre} aria-label={titre}>
              <h3 className="mb-3 font-extrabold text-marine">{titre}</h3>
              <ul className="grid gap-3 sm:grid-cols-2">
                {liste.map((d) => (
                  <li key={d.id}>
                    <button type="button" onClick={() => onChoisir(d.id)}
                      className="flex h-full w-full items-start gap-3 rounded-xl border-2 border-bordure bg-white p-4 text-left hover:border-bleu hover:bg-ciel focus:border-bleu">
                      <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-fond text-xl font-bold text-marine">{d.icone}</span>
                      <span>
                        <span className="block font-bold text-marine">{d.label}</span>
                        <span className="block text-sm text-discret">{d.description}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  )
}
