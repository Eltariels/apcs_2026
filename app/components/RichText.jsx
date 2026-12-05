import { Fragment } from 'react'
import { safeHref } from '~/content/richtext.js'

// Affiche un texte riche (JSON TipTap) en éléments React.
// Seuls les éléments autorisés sont rendus : aucun HTML libre n'est injecté.

function renderMarks(text, marks = [], key) {
  let el = text
  for (const m of marks) {
    if (m.type === 'bold') el = <strong>{el}</strong>
    else if (m.type === 'italic') el = <em>{el}</em>
    else if (m.type === 'link') {
      const href = safeHref(m.attrs?.href)
      if (href) el = <a href={href}>{el}</a>
    }
  }
  return <Fragment key={key}>{el}</Fragment>
}

function renderNode(node, key) {
  if (!node) return null
  const children = (node.content ?? []).map((c, i) => renderNode(c, i))
  switch (node.type) {
    case 'doc': return <Fragment key={key}>{children}</Fragment>
    case 'paragraph': return <p key={key}>{children}</p>
    case 'heading': return node.attrs?.level === 3 ? <h3 key={key}>{children}</h3> : <h2 key={key}>{children}</h2>
    case 'text': return renderMarks(node.text ?? '', node.marks, key)
    case 'bulletList': return <ul key={key}>{children}</ul>
    case 'orderedList': return <ol key={key} start={node.attrs?.start}>{children}</ol>
    case 'listItem': return <li key={key}>{children}</li>
    case 'blockquote': return <blockquote key={key}>{children}</blockquote>
    case 'hardBreak': return <br key={key} />
    case 'horizontalRule': return <hr key={key} />
    default: return null
  }
}

/** @param {{ doc: any, className?: string }} props */
export function RichText({ doc, className = '' }) {
  return <div className={`texte-riche ${className}`}>{renderNode(doc, 'doc')}</div>
}
