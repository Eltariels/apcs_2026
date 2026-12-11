import { useRef, useState } from 'react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { EMPTY_DOC, safeHref } from '~/content/richtext.js'

/**
 * Éditeur de texte riche (TipTap), avec une barre d'outils aux boutons écrits en clair.
 * Le contenu (JSON) est recopié dans un champ caché `name` du formulaire,
 * ou transmis à `onChange(document)` (dans un bloc de page).
 * @param {{ name?: string, id?: string, label: string, defaultValue?: any, error?: string, hint?: string,
 *   required?: boolean, compact?: boolean, onChange?: (doc: any) => void }} props
 */
export function RichTextEditor({ name, id, label, defaultValue, error, hint, required = false, compact = false, onChange }) {
  const hidden = useRef(/** @type {HTMLInputElement | null} */ (null))
  const zone = useRef(/** @type {HTMLDivElement | null} */ (null))
  const rappel = useRef(onChange)
  rappel.current = onChange
  const cle = id ?? name
  const [initial] = useState(() => defaultValue ?? EMPTY_DOC)
  // Valeur contrôlée : avec un champ caché « non contrôlé », React remettrait
  // la valeur de départ à chaque nouvel affichage (ex. après la sauvegarde auto).
  const [json, setJson] = useState(() => JSON.stringify(initial))

  const editor = useEditor({
    immediatelyRender: false, // rendu serveur : l'éditeur s'affiche une fois la page chargée
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        code: false, codeBlock: false, strike: false, underline: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
    ],
    content: initial,
    editorProps: {
      attributes: {
        class: `texte-riche ${compact ? 'min-h-40' : 'min-h-72'} px-5 py-4 text-lg focus:outline-none`,
        'aria-label': label,
        'aria-multiline': 'true',
        role: 'textbox',
      },
    },
    onUpdate({ editor }) {
      const doc = editor.getJSON()
      const valeur = JSON.stringify(doc)
      setJson(valeur)
      if (rappel.current) {
        rappel.current(doc)
        zone.current?.dispatchEvent(new Event('input', { bubbles: true }))
      }
      if (!hidden.current) return
      hidden.current.value = valeur // disponible tout de suite pour un envoi immédiat
      // Prévient le formulaire (alerte « non enregistré » et sauvegarde automatique).
      hidden.current.dispatchEvent(new Event('input', { bubbles: true }))
    },
  })

  return (
    <div ref={zone} className="flex flex-col gap-1.5">
      <span id={`${cle}-label`} className="font-bold">{label}{required && <span className="font-normal text-discret"> (obligatoire pour publier)</span>}</span>
      {name && <input ref={hidden} type="hidden" name={name} value={json} />}
      <div className={`overflow-hidden rounded-xl border-2 bg-white ${error ? 'border-danger' : 'border-bordure focus-within:border-bleu'}`}>
        <Toolbar editor={editor} />
        {editor ? <EditorContent editor={editor} /> : <div className={`${compact ? 'min-h-40' : 'min-h-72'} px-5 py-4 text-discret`}>Chargement de l’éditeur…</div>}
      </div>
      {hint && !error && <p className="text-sm text-discret">{hint}</p>}
      {error && <p className="font-semibold text-danger">{error}</p>}
    </div>
  )
}

function Toolbar({ editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => e ? {
      bold: e.isActive('bold'), italic: e.isActive('italic'),
      h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }),
      ul: e.isActive('bulletList'), ol: e.isActive('orderedList'), quote: e.isActive('blockquote'),
      link: e.isActive('link'), undo: e.can().undo(), redo: e.can().redo(),
    } : null,
  })
  if (!editor || !s) return <div className="h-14 border-b border-bordure bg-fond" />

  const chain = () => editor.chain().focus()
  function lien() {
    const actuel = editor.getAttributes('link').href ?? ''
    const saisi = window.prompt('Adresse du lien (ex. https://www.exemple.fr ou 06 80 24 86 54) :', actuel)
    if (saisi === null) return
    let href = saisi.trim()
    if (!href) { chain().unsetLink().run(); return }
    if (/^[\d\s.+]{8,}$/.test(href)) href = `tel:${href.replace(/[\s.]/g, '')}`
    else if (/^[^\s@]+@[^\s@]+$/.test(href)) href = `mailto:${href}`
    else if (!/^(https?:|mailto:|tel:|\/)/i.test(href)) href = `https://${href}`
    if (!safeHref(href)) { window.alert('Cette adresse n’est pas valide.'); return }
    chain().extendMarkRange('link').setLink({ href }).run()
  }

  const boutons = [
    ['Gras', s.bold, () => chain().toggleBold().run(), 'font-extrabold'],
    ['Italique', s.italic, () => chain().toggleItalic().run(), 'italic'],
    ['Titre', s.h2, () => chain().toggleHeading({ level: 2 }).run()],
    ['Sous-titre', s.h3, () => chain().toggleHeading({ level: 3 }).run()],
    ['• Liste', s.ul, () => chain().toggleBulletList().run()],
    ['1. Liste', s.ol, () => chain().toggleOrderedList().run()],
    ['Citation', s.quote, () => chain().toggleBlockquote().run()],
    [s.link ? 'Modifier le lien' : 'Lien', s.link, lien],
  ]

  return (
    <div role="toolbar" aria-label="Mise en forme du texte" className="flex flex-wrap gap-1.5 border-b border-bordure bg-fond p-2">
      {boutons.map(([txt, actif, fn, cls]) => (
        <button key={txt} type="button" aria-pressed={actif} onClick={fn}
          className={`min-h-10 rounded-lg px-3 text-sm font-semibold ${actif ? 'bg-marine text-white' : 'bg-white text-encre hover:bg-ciel'} ${cls ?? ''}`}>{txt}</button>
      ))}
      <span className="mx-1 w-px bg-bordure" aria-hidden="true" />
      <button type="button" disabled={!s.undo} onClick={() => chain().undo().run()} className="min-h-10 rounded-lg bg-white px-3 text-sm font-semibold disabled:opacity-40">Annuler</button>
      <button type="button" disabled={!s.redo} onClick={() => chain().redo().run()} className="min-h-10 rounded-lg bg-white px-3 text-sm font-semibold disabled:opacity-40">Rétablir</button>
    </div>
  )
}
