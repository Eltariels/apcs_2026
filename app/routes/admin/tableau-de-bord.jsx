import { Link } from 'react-router'
import { count, desc, eq, gt } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { can } from '~/lib/permissions.js'
import { Alert, Card, PageHeader, formatDate } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Tableau de bord · APCS' }]

export async function loader({ context }) {
  const user = currentUser(context)
  const db = getDb()
  const result = { comptes: null, enAttente: 0, activite: [], erreurs24h: 0 }
  if (can(user, 'users.manage')) {
    result.comptes = (await db.select({ n: count() }).from(schema.users).get())?.n ?? 0
    result.enAttente = (await db.select({ n: count() }).from(schema.users).where(eq(schema.users.status, 'pending')).get())?.n ?? 0
  }
  if (can(user, 'logs.view')) {
    result.activite = await db.select().from(schema.activityLog).orderBy(desc(schema.activityLog.createdAt)).limit(8).all()
    result.erreurs24h = (await db.select({ n: count() }).from(schema.errorLog)
      .where(gt(schema.errorLog.createdAt, Date.now() - 86400000)).get())?.n ?? 0
  }
  return { nom: user.name, ...result }
}

export default function TableauDeBord({ loaderData: d }) {
  return (
    <>
      <PageHeader title={`Bonjour ${d.nom.split(' ')[0]}`} description="Bienvenue dans le back-office de l’APCS." />

      <div className="mb-8 flex flex-col gap-3">
        {d.enAttente > 0 && (
          <Alert type="alerte">
            {d.enAttente} inscription{d.enAttente > 1 ? 's' : ''} en attente de validation.{' '}
            <Link to="/admin/comptes?statut=pending" className="underline underline-offset-4">Voir les comptes</Link>
          </Alert>
        )}
        {d.erreurs24h > 0 && (
          <Alert type="erreur">
            {d.erreurs24h} erreur{d.erreurs24h > 1 ? 's' : ''} technique{d.erreurs24h > 1 ? 's' : ''} ces dernières 24 h.{' '}
            <Link to="/admin/erreurs" className="underline underline-offset-4">Voir le journal d’erreurs</Link>
          </Alert>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="text-xl font-extrabold text-marine">Contenus</h2>
          <p className="mt-2 text-discret">Les pages, chiens, actualités et la médiathèque arrivent dans les prochaines étapes.</p>
        </Card>
        {d.comptes !== null && (
          <Card>
            <h2 className="text-xl font-extrabold text-marine">Comptes</h2>
            <p className="mt-2 text-4xl font-extrabold text-bleu">{d.comptes}</p>
            <Link to="/admin/comptes" className="mt-2 inline-block font-bold text-bleu underline underline-offset-4">Gérer les comptes</Link>
          </Card>
        )}
      </div>

      {d.activite.length > 0 && (
        <Card className="mt-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-xl font-extrabold text-marine">Activité récente</h2>
            <Link to="/admin/journal" className="font-bold text-bleu underline underline-offset-4">Tout le journal</Link>
          </div>
          <ul className="divide-y divide-bordure">
            {d.activite.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 py-3">
                <span>{a.summary}</span>
                <span className="text-sm text-discret">{formatDate(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
