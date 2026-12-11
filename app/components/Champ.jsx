import { GalleryPicker, MediaPicker } from './MediaPicker.jsx'
import { RichTextEditor } from './RichTextEditor.jsx'

// Affiche le bon champ de saisie selon son type (texte, image, case à cocher…).
// Utilisé par l'éditeur de contenus, les réglages, les blocs de page et les extensions.
//
// Deux façons de l'utiliser :
// - dans un formulaire classique : `name` + `value` (valeur de départ) ;
// - « contrôlé » (blocs de page) : `value` + `onChange(nouvelleValeur)`, sans `name`.

const INPUT = 'min-h-12 rounded-xl border-2 bg-white px-4 text-lg focus:border-bleu'

const TYPES_INPUT = { text: 'text', tel: 'tel', email: 'email', url: 'url', link: 'text', date: 'date' }

/**
 * @param {{ f: import('~/content/fields.js').FieldDef, id?: string, name?: string, value?: any,
 *   onChange?: (v: any) => void, onSaisie?: (v: any) => void, medias?: Record<string, any>,
 *   error?: string, peutEnvoyer?: boolean, compact?: boolean }} props
 * - medias   : images connues, par id (pour afficher les vignettes)
 * - onSaisie : prévenu à chaque frappe (formulaire classique), ex. pour un aperçu en direct
 */
export function Champ({ f, id, name, value, onChange, onSaisie, medias = {}, error, peutEnvoyer = true, compact = false }) {
  const cle = id ?? name ?? f.name
  const controle = !!onChange
  const aideId = f.hint || error ? `${cle}-aide` : undefined
  const aide = (
    <>
      {f.hint && !error && <p id={`${cle}-aide`} className="text-sm text-discret">{f.hint}</p>}
      {error && <p id={`${cle}-aide`} className="font-semibold text-danger">{error}</p>}
    </>
  )
  const obligatoire = f.required && <span className="font-normal text-discret"> (obligatoire)</span>
  // En mode contrôlé : `value` + onChange ; sinon : valeur de départ.
  const lie = (lire = (ev) => ev.target.value) => (controle
    ? { value: value ?? '', onChange: (ev) => onChange(lire(ev)) }
    : { defaultValue: value ?? '', onChange: onSaisie ? (ev) => onSaisie(lire(ev)) : undefined })

  switch (f.type) {
    case 'richtext':
      return <RichTextEditor name={name} id={cle} label={f.label} defaultValue={value} error={error} hint={f.hint}
        required={f.required} compact={compact} onChange={onChange} />
    case 'image':
      return <MediaPicker name={name} label={f.label} hint={f.hint} error={error} required={f.required}
        value={value ? medias[value] ?? null : null} peutEnvoyer={peutEnvoyer} onChange={onChange && ((m) => onChange(m?.id ?? null, m))} />
    case 'gallery':
      return <GalleryPicker name={name} label={f.label} hint={f.hint} error={error} max={f.max}
        value={(value ?? []).map((i) => medias[i]).filter(Boolean)} peutEnvoyer={peutEnvoyer}
        onChange={onChange && ((liste) => onChange(liste.map((m) => m.id), liste))} />
    case 'boolean':
      return (
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 border-bordure bg-white px-4">
          <input type="checkbox" name={name} value="1" className="size-6 shrink-0 accent-bleu"
            {...(controle ? { checked: !!value, onChange: (ev) => onChange(ev.target.checked) } : { defaultChecked: !!value })} />
          <span className="font-semibold">{f.label}</span>
        </label>
      )
    case 'select':
      return (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={cle} className="font-bold">{f.label}{obligatoire}</label>
          <select id={cle} name={name} aria-describedby={aideId} {...lie()} className={`${INPUT} border-bordure px-3`}>
            {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {aide}
        </div>
      )
  }

  const zoneTexte = f.type === 'textarea'
  const Tag = zoneTexte ? 'textarea' : 'input'
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={cle} className="font-bold">{f.label}{obligatoire}</label>
      <Tag id={cle} name={name} maxLength={f.max} placeholder={f.placeholder}
        type={zoneTexte ? undefined : TYPES_INPUT[f.type] ?? 'text'}
        rows={zoneTexte ? (f.max && f.max <= 200 ? 2 : 3) : undefined}
        inputMode={f.type === 'tel' ? 'tel' : undefined}
        autoComplete={f.type === 'email' || f.type === 'tel' ? 'off' : undefined}
        aria-invalid={error ? true : undefined} aria-describedby={aideId}
        {...lie()}
        className={`${INPUT} ${zoneTexte ? 'py-2.5' : ''} ${f.type === 'date' ? 'max-w-64 px-3' : ''} ${error ? 'border-danger' : 'border-bordure'}`} />
      {aide}
    </div>
  )
}

/**
 * Regroupe des champs par section (dans l'ordre de déclaration).
 * @param {import('~/content/fields.js').FieldDef[]} fields
 * @returns {{ nom: string, champs: import('~/content/fields.js').FieldDef[] }[]}
 */
export function sections(fields) {
  const out = []
  for (const f of fields) {
    const nom = f.section ?? ''
    let s = out.find((x) => x.nom === nom)
    if (!s) out.push((s = { nom, champs: [] }))
    s.champs.push(f)
  }
  return out
}

/**
 * Les champs d'une section, les cases à cocher regroupées côte à côte.
 * @param {{ champs: import('~/content/fields.js').FieldDef[], rendre: (f: any) => any }} props
 */
export function ChampsSection({ champs, rendre }) {
  const cases = champs.filter((f) => f.type === 'boolean')
  const autres = champs.filter((f) => f.type !== 'boolean')
  return (
    <>
      {cases.length > 0 && <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,15rem),1fr))]">{cases.map((f) => <div key={f.name}>{rendre(f)}</div>)}</div>}
      {autres.map((f) => <div key={f.name}>{rendre(f)}</div>)}
    </>
  )
}
