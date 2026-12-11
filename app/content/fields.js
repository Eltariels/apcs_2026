// Champs du CMS : valeur vide, nettoyage, validation.
// Partagé serveur / interface, et utilisé partout où l'on saisit quelque chose :
// contenus (actualités, chiens, pages), réglages du site, blocs de page, extensions.

import { EMPTY_DOC, isDocEmpty, safeHref, sanitizeDoc } from './richtext.js'

/**
 * @typedef {'text'|'textarea'|'richtext'|'image'|'gallery'|'select'|'date'|'boolean'|'tel'|'email'|'url'|'link'|'blocks'} FieldType
 * @typedef {{ name: string, type: FieldType, label: string, required?: boolean, max?: number, hint?: string,
 *   section?: string, placeholder?: string, default?: any, options?: { value: string, label: string }[] }} FieldDef
 */

export const UUID = /^[0-9a-f-]{36}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const MAX_GALLERY = 20
export const MAX_BLOCKS = 80

/** Valeur vide (ou par défaut) d'un champ. @param {FieldDef} f */
export function emptyValue(f) {
  if (f.default !== undefined) return structuredClone(f.default)
  switch (f.type) {
    case 'richtext': return EMPTY_DOC
    case 'image': return null
    case 'gallery': case 'blocks': return []
    case 'boolean': return false
    case 'select': return f.options?.[0]?.value ?? ''
    default: return ''
  }
}

/** Valeurs vides de plusieurs champs. @param {FieldDef[]} fields */
export function emptyValues(fields) {
  return Object.fromEntries(fields.map((f) => [f.name, emptyValue(f)]))
}

/**
 * Numéro de téléphone → lien « tel: » international (06 80 24 86 54 → tel:+33680248654).
 * @param {string} tel
 */
export function telHref(tel) {
  const brut = String(tel ?? '').replace(/[^\d+]/g, '')
  if (/^0\d{9}$/.test(brut)) return `tel:+33${brut.slice(1)}`
  return brut ? `tel:${brut}` : ''
}

/**
 * Adresse saisie par un bénévole → lien utilisable.
 * Accepte : /une-page, https://…, un email, un numéro de téléphone, ou « www.exemple.fr ».
 * @param {string} saisie @returns {string} '' si invalide
 */
export function normalizeLink(saisie) {
  let href = String(saisie ?? '').trim()
  if (!href) return ''
  if (href.startsWith('/')) return /^\/(?!\/)\S*$/.test(href) ? href.slice(0, 500) : ''
  if (/^\+?[\d\s.()-]{8,}$/.test(href)) href = telHref(href)
  else if (EMAIL.test(href)) href = `mailto:${href}`
  else if (!/^(https?:|mailto:|tel:)/i.test(href)) href = `https://${href}`
  if (!safeHref(href) || /\s/.test(href)) return ''
  // Adresse web : un vrai nom de domaine (exemple.fr), pas « https://javascript:… ».
  if (/^https?:/i.test(href)) {
    try { if (!/^[\w.-]+\.[a-z]{2,}$/i.test(new URL(href).hostname)) return '' } catch { return '' }
  }
  return href.slice(0, 500)
}

/** Est-ce une valeur vide ? (pour les champs obligatoires) @param {FieldDef} f */
export function isEmptyValue(f, v) {
  switch (f.type) {
    case 'richtext': return isDocEmpty(v)
    case 'image': return !v
    case 'gallery': case 'blocks': return !(Array.isArray(v) && v.length)
    case 'boolean': return false
    default: return !String(v ?? '').trim()
  }
}

/**
 * Nettoie et valide la valeur d'un champ.
 * `raw` est ce que donne le formulaire (texte, liste de textes pour une galerie)
 * ou une valeur déjà décodée (dans un bloc de page).
 * Tolérant : une valeur invalide est remplacée par une valeur vide, avec un message.
 * @param {FieldDef} f @param {any} raw @param {{ blockTypes?: (id: string) => any }} [opts]
 * @returns {{ value: any, error?: string }}
 */
export function cleanValue(f, raw, opts = {}) {
  switch (f.type) {
    case 'richtext': {
      let doc = EMPTY_DOC
      try { doc = sanitizeDoc(typeof raw === 'string' ? JSON.parse(raw) : raw) ?? EMPTY_DOC } catch { /* illisible : vide */ }
      if (JSON.stringify(doc).length > 300_000) return { value: doc, error: 'Texte trop long.' }
      return { value: doc }
    }
    case 'image': {
      const id = String(raw ?? '')
      return { value: UUID.test(id) ? id : null }
    }
    case 'gallery': {
      const liste = Array.isArray(raw) ? raw : raw == null ? [] : [raw]
      const ids = [...new Set(liste.map(String).filter((v) => UUID.test(v)))]
      const max = f.max ?? MAX_GALLERY
      return { value: ids.slice(0, max), error: ids.length > max ? `${max} photos maximum.` : undefined }
    }
    case 'boolean':
      return { value: raw === true || raw === '1' || raw === 'on' }
    case 'date': {
      const v = String(raw ?? '').trim()
      return { value: DATE.test(v) ? v : '', error: v && !DATE.test(v) ? 'Date invalide.' : undefined }
    }
    case 'select': {
      const v = String(raw ?? '')
      return { value: f.options?.some((o) => o.value === v) ? v : (f.options?.[0]?.value ?? '') }
    }
    case 'blocks':
      return cleanBlocks(f, raw, opts.blockTypes)
  }

  // Champs texte (text, textarea, tel, email, url, link).
  const max = f.max ?? (f.type === 'textarea' ? 5000 : 500)
  const v = String(raw ?? '').replace(/\r\n/g, '\n').trim()
  const coupe = v.slice(0, max)
  const trop = v.length > max ? `${max} caractères maximum.` : undefined
  if (!coupe) return { value: '', error: trop }
  if (f.type === 'tel') {
    const ok = /^\+?[\d\s.()-]{8,20}$/.test(coupe) && coupe.replace(/\D/g, '').length >= 9
    return ok ? { value: coupe, error: trop } : { value: '', error: 'Numéro de téléphone invalide (ex. : 06 80 24 86 54).' }
  }
  if (f.type === 'email') {
    return EMAIL.test(coupe) ? { value: coupe.toLowerCase() } : { value: '', error: 'Adresse email invalide.' }
  }
  if (f.type === 'url') {
    const href = /^https?:\/\//i.test(coupe) ? coupe : `https://${coupe}`
    return safeHref(href) && !/\s/.test(href) && /^https?:\/\/[^/\s]+\.[^/\s]+/.test(href)
      ? { value: href } : { value: '', error: 'Adresse web invalide (ex. : https://www.facebook.com/…).' }
  }
  if (f.type === 'link') {
    const href = normalizeLink(coupe)
    return href ? { value: href } : { value: '', error: 'Lien invalide : une page du site (/adopter), une adresse web, un email ou un téléphone.' }
  }
  return { value: coupe, error: trop }
}

/**
 * Lit plusieurs champs depuis un formulaire.
 * @param {FieldDef[]} fields @param {FormData} form @param {{ blockTypes?: (id: string) => any }} [opts]
 */
export function parseFields(fields, form, opts) {
  /** @type {Record<string, any>} */
  const values = {}
  /** @type {Record<string, string>} */
  const errors = {}
  for (const f of fields) {
    const raw = f.type === 'gallery' ? form.getAll(f.name) : form.get(f.name)
    const { value, error } = cleanValue(f, raw, opts)
    values[f.name] = value
    if (error) errors[f.name] = error
  }
  return { values, errors }
}

/** Champs obligatoires manquants. @param {FieldDef[]} fields @param {Record<string, any>} values */
export function missingFields(fields, values, message = 'Obligatoire.') {
  /** @type {Record<string, string>} */
  const manquants = {}
  for (const f of fields) if (f.required && isEmptyValue(f, values?.[f.name])) manquants[f.name] = message
  return manquants
}

// --- Blocs de page -------------------------------------------------------------

/** Identifiant court d'un bloc (stable : sert de clé à l'écran). */
export function blockId() {
  return Math.random().toString(36).slice(2, 10)
}

/**
 * Nettoie une liste de blocs. Les blocs d'un type inconnu sont retirés.
 * @param {FieldDef} f @param {any} raw @param {((id: string) => any) | undefined} blockTypes
 */
function cleanBlocks(f, raw, blockTypes) {
  let liste = raw
  if (typeof raw === 'string') { try { liste = JSON.parse(raw || '[]') } catch { liste = [] } }
  if (!Array.isArray(liste) || !blockTypes) return { value: [] }
  const value = []
  const problemes = []
  for (const b of liste.slice(0, MAX_BLOCKS)) {
    const def = b && typeof b === 'object' ? blockTypes(String(b.type)) : null
    if (!def) continue
    const bloc = { id: /^[a-z0-9]{4,12}$/.test(String(b.id)) ? String(b.id) : blockId(), type: def.id }
    for (const champ of def.fields) {
      const r = cleanValue(champ, b[champ.name])
      bloc[champ.name] = r.value
      if (r.error) problemes.push(`Bloc ${value.length + 1} (${def.label}) – ${champ.label} : ${r.error}`)
    }
    value.push(bloc)
  }
  if (liste.length > MAX_BLOCKS) problemes.push(`${MAX_BLOCKS} blocs maximum.`)
  return { value, error: problemes.length ? problemes.join(' ') : undefined }
}

/**
 * Blocs incomplets (champ obligatoire vide), pour bloquer la publication.
 * @param {any[]} blocks @param {(id: string) => any} blockTypes @returns {string[]}
 */
export function incompleteBlocks(blocks, blockTypes) {
  const out = []
  ;(blocks ?? []).forEach((b, i) => {
    const def = blockTypes(b.type)
    if (!def) return
    const manque = def.fields.filter((c) => c.required && isEmptyValue(c, b[c.name]))
    if (manque.length) out.push(`Bloc ${i + 1} (${def.label}) : ${manque.map((c) => c.label.toLowerCase()).join(', ')} à remplir.`)
    else if (def.check?.(b)) out.push(`Bloc ${i + 1} (${def.label}) : ${def.check(b)}.`)
  })
  return out
}

/**
 * Toutes les images utilisées par des valeurs (champs image, galeries, et blocs).
 * @param {FieldDef[]} fields @param {Record<string, any> | null | undefined} values
 * @param {(id: string) => any} [blockTypes] @returns {Map<string, string>} id → libellé du champ
 */
export function imagesUsed(fields, values, blockTypes) {
  const out = new Map()
  if (!values) return out
  for (const f of fields) {
    const v = values[f.name]
    if (f.type === 'image' && v) { if (!out.has(v)) out.set(v, f.label) }
    else if (f.type === 'gallery' && Array.isArray(v)) { for (const id of v) if (id && !out.has(id)) out.set(id, f.label) }
    else if (f.type === 'blocks' && Array.isArray(v) && blockTypes) {
      v.forEach((b, i) => {
        const def = blockTypes(b.type)
        if (!def) return
        for (const [id] of imagesUsed(def.fields, b)) if (!out.has(id)) out.set(id, `${f.label} – bloc ${i + 1} (${def.label})`)
      })
    }
  }
  return out
}
