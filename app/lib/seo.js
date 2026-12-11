import { mediaUrl } from './format.js'

// Balises pour Google et le partage (Facebook…), communes aux pages publiques.

/**
 * Réglages du site depuis les données de la mise en page publique (dans une fonction `meta`).
 * @param {any[]} matches
 */
export function siteFromMatches(matches) {
  return matches?.find((m) => m?.id === 'site')?.data?.site ?? null
}

/**
 * @param {{ titre: string, description?: string, image?: any, url: string, site?: any,
 *   type?: string, canonical?: string, noindex?: boolean }} p
 */
export function metaTags({ titre, description = '', image = null, url, site = null, type = 'website', canonical, noindex = false }) {
  const nom = site?.siteName ?? 'APCS'
  const desc = (description || site?.seoDescription || site?.tagline || '').slice(0, 160)
  const img = image ? new URL(mediaUrl(image.keyLarge), url).toString() : null
  const lien = canonical ? new URL(canonical, url).toString() : url
  return [
    { title: titre ? `${titre} · ${nom}` : `${nom} – ${site?.siteFullName ?? ''}` },
    ...(desc ? [{ name: 'description', content: desc }, { property: 'og:description', content: desc }] : []),
    { property: 'og:type', content: type },
    { property: 'og:title', content: titre || nom },
    { property: 'og:site_name', content: nom },
    { property: 'og:url', content: lien },
    ...(img ? [{ property: 'og:image', content: img }] : []),
    { tagName: 'link', rel: 'canonical', href: lien },
    ...(noindex ? [{ name: 'robots', content: 'noindex' }] : []),
  ]
}
