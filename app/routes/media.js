import { env } from 'cloudflare:workers'

// Sert les fichiers de la médiathèque depuis R2 : /media/<id>/<version>-large.webp
// Les adresses changent à chaque remplacement : on peut donc mettre en cache un an.
export async function loader({ request, params }) {
  const key = params['*'] ?? ''
  if (!/^[0-9a-f-]{36}\/[A-Za-z0-9_-]+-(large|medium|thumb)\.(webp|jpg)$/.test(key)) {
    return new Response('Introuvable', { status: 404 })
  }
  const object = await env.MEDIA.get(key, { onlyIf: request.headers })
  if (!object) return new Response('Introuvable', { status: 404 })

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('etag', object.httpEtag)
  headers.set('cache-control', 'public, max-age=31536000, immutable')
  headers.set('x-content-type-options', 'nosniff')
  // Réponse conditionnelle : le navigateur a déjà la bonne version.
  if (!('body' in object) || !object.body) return new Response(null, { status: 304, headers })
  return new Response(object.body, { headers })
}
