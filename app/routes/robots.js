// Consignes pour les moteurs de recherche (/robots.txt).
export function loader({ request }) {
  const origine = new URL(request.url).origin
  return new Response(`User-agent: *\nDisallow: /admin\n\nSitemap: ${origine}/sitemap.xml\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' },
  })
}
