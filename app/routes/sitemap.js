import { and, eq, inArray, isNull, lte, or } from 'drizzle-orm'
import { getDb, schema } from '~/lib/db.server.js'
import { getHomePageId } from '~/lib/settings.server.js'
import { CONTENT_TYPES } from '~/content/types.js'
import { PAGES_FIXES } from '~/content/menus.js'

// Plan du site pour Google (/sitemap.xml) : toutes les adresses en ligne.

const echapper = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export async function loader({ request }) {
  const origine = new URL(request.url).origin
  const now = Date.now()
  const [contenus, accueil] = await Promise.all([
    getDb().select({ id: schema.entries.id, type: schema.entries.type, slug: schema.entries.slug, updatedAt: schema.entries.updatedAt })
      .from(schema.entries).where(and(isNull(schema.entries.deletedAt), inArray(schema.entries.type, Object.keys(CONTENT_TYPES)),
        or(eq(schema.entries.status, 'published'), eq(schema.entries.status, 'archived'), and(eq(schema.entries.status, 'scheduled'), lte(schema.entries.publishAt, now)))))
      .all(),
    getHomePageId(),
  ])
  const urls = [
    ...PAGES_FIXES.map((p) => ({ loc: p.url })),
    ...contenus.filter((c) => c.slug && c.id !== accueil).map((c) => ({ loc: `${CONTENT_TYPES[c.type].public}/${c.slug}`, lastmod: c.updatedAt })),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${echapper(origine + u.loc)}</loc>${u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=86400', 'X-Apcs-Cache': 'public' },
  })
}
