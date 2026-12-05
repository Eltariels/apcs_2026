// Texte riche (format JSON de l'éditeur TipTap).
// On ne stocke et n'affiche QUE les éléments autorisés ci-dessous : pas de HTML libre,
// donc pas de risque d'injection de code dans le site.

const NODES = new Set(['doc', 'paragraph', 'heading', 'text', 'bulletList', 'orderedList', 'listItem', 'blockquote', 'hardBreak', 'horizontalRule'])
const MARKS = new Set(['bold', 'italic', 'link'])

/** Lien autorisé : http(s), mailto, tel ou adresse interne. @param {unknown} href */
export function safeHref(href) {
  if (typeof href !== 'string') return null
  const h = href.trim()
  if (/^(https?:\/\/|mailto:|tel:)/i.test(h) || (h.startsWith('/') && !h.startsWith('//'))) return h.slice(0, 2000)
  return null
}

/**
 * Nettoie un document : retire tout ce qui n'est pas autorisé.
 * @param {any} node
 * @param {number} [depth]
 * @returns {any}
 */
export function sanitizeDoc(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 20 || !NODES.has(node.type)) return null
  const out = { type: node.type }

  if (node.type === 'text') {
    if (typeof node.text !== 'string' || !node.text) return null
    out.text = node.text.slice(0, 20000)
    const marks = (Array.isArray(node.marks) ? node.marks : [])
      .filter((m) => m && MARKS.has(m.type))
      .map((m) => {
        if (m.type !== 'link') return { type: m.type }
        const href = safeHref(m.attrs?.href)
        return href ? { type: 'link', attrs: { href } } : null
      })
      .filter(Boolean)
    if (marks.length) out.marks = marks
    return out
  }
  if (node.type === 'heading') {
    out.attrs = { level: node.attrs?.level === 3 ? 3 : 2 }
  }
  if (node.type === 'orderedList' && Number.isInteger(node.attrs?.start) && node.attrs.start > 1) {
    out.attrs = { start: Math.min(node.attrs.start, 10000) }
  }
  if (Array.isArray(node.content)) {
    const content = node.content.slice(0, 2000).map((c) => sanitizeDoc(c, depth + 1)).filter(Boolean)
    if (content.length) out.content = content
  }
  return out
}

/** Document vide. */
export const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] }

/** Texte brut d'un document (pour le résumé automatique, la recherche, Google). @param {any} node */
export function docToText(node) {
  if (!node) return ''
  if (node.type === 'text') return node.text ?? ''
  if (node.type === 'hardBreak') return ' '
  const inner = (node.content ?? []).map(docToText).join(node.type === 'doc' ? ' ' : '')
  return ['paragraph', 'heading', 'listItem', 'blockquote'].includes(node.type) ? `${inner} ` : inner
}

/** Le document contient-il du texte ? @param {any} doc */
export function isDocEmpty(doc) {
  return docToText(doc).trim().length === 0
}

/** Résumé court : coupe proprement au mot. @param {string} text @param {number} max */
export function truncate(text, max = 200) {
  const t = text.replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  return `${t.slice(0, max).replace(/\s+\S*$/, '')}…`
}
