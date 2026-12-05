import { Form, Link } from 'react-router'
import { count, desc, lt } from 'drizzle-orm'
import { requirePermission } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { can } from '~/lib/permissions.js'
import { Alert, Button, Card, PageHeader, formatDate } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Journal d’erreurs · APCS' }]

const PAR_PAGE = 50

export async function loader({ request, context }) {
  const user = requirePermission(context, 'logs.view')
  const page = Math.max(1, Number(new URL(request.url).searchParams.get('page')) || 1)
  const db = getDb()
  const [erreurs, total] = await Promise.all([
    db.select().from(schema.errorLog).orderBy(desc(schema.errorLog.createdAt)).limit(PAR_PAGE).offset((page - 1) * PAR_PAGE).all(),
    db.select({ n: count() }).from(schema.errorLog).get(),
  ])
  return { erreurs, total: total?.n ?? 0, page, pages: Math.max(1, Math.ceil((total?.n ?? 0) / PAR_PAGE)), peutPurger: can(user, 'settings.manage') }
}

// Purge des erreurs de plus de 30 jours.
export async function action({ request, context }) {
  const user = requirePermission(context, 'settings.manage')
  assertSameOrigin(request)
  const limite = Date.now() - 30 * 86400000
  await getDb().delete(schema.errorLog).where(lt(schema.errorLog.createdAt, limite))
  await logActivity(request, { user, action: 'logs.purge_errors', entityType: 'error_log', summary: `${user.name} a purgé les erreurs de plus de 30 jours` })
  return { ok: 'Erreurs de plus de 30 jours supprimées.' }
}

export default function Erreurs({ loaderData, actionData }) {
  const { erreurs, total, page, pages, peutPurger } = loaderData
  return (
    <>
      <PageHeader title="Journal d’erreurs" description={`${total} erreur${total > 1 ? 's' : ''} technique${total > 1 ? 's' : ''} enregistrée${total > 1 ? 's' : ''}`}>
        {peutPurger && total > 0 && (
          <Form method="post"><Button variant="secondaire">Purger (plus de 30 jours)</Button></Form>
        )}
      </PageHeader>
      {actionData?.ok && <div className="mb-6"><Alert type="succes">{actionData.ok}</Alert></div>}
      {erreurs.length === 0 ? (
        <Card><p className="text-discret">Aucune erreur enregistrée. Tout va bien.</p></Card>
      ) : (
        <div className="flex flex-col gap-4">
          {erreurs.map((e) => (
            <Card key={e.id}>
              <div className="flex flex-wrap justify-between gap-2 text-sm text-discret">
                <span className="font-mono">{e.method} {e.path}</span><span>{formatDate(e.createdAt)}</span>
              </div>
              <p className="mt-2 font-bold text-danger">{e.message}</p>
              {e.stack && (
                <details className="mt-2"><summary className="cursor-pointer font-semibold text-bleu">Détail technique</summary>
                  <pre className="mt-2 overflow-x-auto rounded-lg bg-fond p-3 text-xs">{e.stack}</pre>
                </details>
              )}
            </Card>
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4">
          {page > 1 && <Link to={`?page=${page - 1}`} className="font-bold text-bleu underline underline-offset-4">← Plus récent</Link>}
          <span>Page {page} sur {pages}</span>
          {page < pages && <Link to={`?page=${page + 1}`} className="font-bold text-bleu underline underline-offset-4">Plus ancien →</Link>}
        </nav>
      )}
    </>
  )
}
