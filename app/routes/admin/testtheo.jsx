import { Form, Link } from 'react-router'
import { and, count, desc, eq, gt, isNull } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { can } from '~/lib/permissions.js'
import { EntryStatus } from '~/components/EntryStatus.jsx'
import { Alert, Button, Card, PageHeader, formatDate } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Testtheo · APCS' }]

export async function loader({ context }) {
    const user = currentUser(context)
    const db = getDb()
    const pasSupprime = isNull(schema.entries.deletedAt)
    const [parStatut, aRelire, mesBrouillons, comptes, enAttente, activite, erreurs, images] = await db.batch([
        db.select({ status: schema.entries.status, n: count() }).from(schema.entries).where(and(eq(schema.entries.type, 'article'), pasSupprime)).groupBy(schema.entries.status),
        db.select({ id: schema.entries.id, title: schema.entries.title, updatedAt: schema.entries.updatedAt }).from(schema.entries)
            .where(and(eq(schema.entries.status, 'pending'), pasSupprime)).orderBy(desc(schema.entries.updatedAt)).limit(5),
        db.select({ id: schema.entries.id, title: schema.entries.title, status: schema.entries.status, updatedAt: schema.entries.updatedAt }).from(schema.entries)
            .where(and(eq(schema.entries.authorId, user.id), pasSupprime)).orderBy(desc(schema.entries.updatedAt)).limit(5),
        db.select({ n: count() }).from(schema.users),
        db.select({ n: count() }).from(schema.users).where(eq(schema.users.status, 'pending')),
        db.select().from(schema.activityLog).orderBy(desc(schema.activityLog.createdAt)).limit(8),
        db.select({ n: count() }).from(schema.errorLog).where(gt(schema.errorLog.createdAt, Date.now() - 86400000)),
        db.select({ n: count() }).from(schema.media).where(isNull(schema.media.deletedAt)),
    ])
    const actus = Object.fromEntries(parStatut.map((r) => [r.status, r.n]))
    return {
        nom: user.name,
        actus,
        images: images[0]?.n ?? 0,
        aRelire: can(user, 'content.publish') ? aRelire : [],
        mesBrouillons,
        peutCreer: can(user, 'content.create'),
        comptes: can(user, 'users.manage') ? comptes[0]?.n ?? 0 : null,
        enAttente: can(user, 'users.manage') ? enAttente[0]?.n ?? 0 : 0,
        activite: can(user, 'logs.view') ? activite : [],
        erreurs24h: can(user, 'logs.view') ? erreurs[0]?.n ?? 0 : 0,
    }
}

export default function TableauDeBord({ loaderData: d }) {
    return (
        <>
            <PageHeader title={`Bonjour ${d.nom.split(' ')[0]}`} description="Bienvenue dans le back-office de l’APCS.">
                {d.peutCreer && (
                    <Form method="post" action="/admin/actualites"><Button name="intent" value="create">+ Nouvelle actualité</Button></Form>
                )}
            </PageHeader>

            <div className="mb-8 flex flex-col gap-3">
                {d.enAttente > 0 && (
                    <Alert type="alerte">{d.enAttente} inscription{d.enAttente > 1 ? 's' : ''} en attente de validation.{' '}
                        <Link to="/admin/comptes?statut=pending" className="underline underline-offset-4">Voir les comptes</Link></Alert>
                )}
                {d.erreurs24h > 0 && (
                    <Alert type="erreur">{d.erreurs24h} erreur{d.erreurs24h > 1 ? 's' : ''} technique{d.erreurs24h > 1 ? 's' : ''} ces dernières 24 h.{' '}
                        <Link to="/admin/erreurs" className="underline underline-offset-4">Voir le journal d’erreurs</Link></Alert>
                )}
            </div>

            <div className="grid gap-6 md:grid-cols-3">
                <Card>
                    <h2 className="text-lg font-extrabold text-marine">Actualités</h2>
                    <p className="mt-2 text-4xl font-extrabold text-bleu">{d.actus.published ?? 0}</p>
                    <p className="text-sm text-discret">en ligne · {d.actus.draft ?? 0} brouillon(s) · {d.actus.scheduled ?? 0} programmée(s) · {d.actus.archived ?? 0} archivée(s)</p>
                    <Link to="/admin/actualites" className="mt-2 inline-block font-bold text-bleu underline underline-offset-4">Gérer les actualités</Link>
                </Card>
                <Card>
                    <h2 className="text-lg font-extrabold text-marine">Médiathèque</h2>
                    <p className="mt-2 text-4xl font-extrabold text-bleu">{d.images}</p>
                    <p className="text-sm text-discret">images</p>
                    <Link to="/admin/medias" className="mt-2 inline-block font-bold text-bleu underline underline-offset-4">Ouvrir la médiathèque</Link>
                </Card>
                {d.comptes !== null && (
                    <Card>
                        <h2 className="text-lg font-extrabold text-marine">Comptes</h2>
                        <p className="mt-2 text-4xl font-extrabold text-bleu">{d.comptes}</p>
                        <Link to="/admin/comptes" className="mt-2 inline-block font-bold text-bleu underline underline-offset-4">Gérer les comptes</Link>
                    </Card>
                )}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
                {d.aRelire.length > 0 && (
                    <Card>
                        <h2 className="mb-3 text-xl font-extrabold text-marine">À relire et publier</h2>
                        <ul className="divide-y divide-bordure">
                            {d.aRelire.map((e) => (
                                <li key={e.id} className="flex flex-wrap justify-between gap-2 py-3">
                                    <Link to={`/admin/actualites/${e.id}`} className="font-bold text-marine underline underline-offset-4">{e.title || 'Sans titre'}</Link>
                                    <span className="text-sm text-discret">{formatDate(e.updatedAt)}</span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                )}
                {d.mesBrouillons.length > 0 && (
                    <Card>
                        <h2 className="mb-3 text-xl font-extrabold text-marine">Mes derniers contenus</h2>
                        <ul className="divide-y divide-bordure">
                            {d.mesBrouillons.map((e) => (
                                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                                    <Link to={`/admin/actualites/${e.id}`} className="font-bold text-marine underline-offset-4 hover:underline">{e.title || 'Sans titre'}</Link>
                                    <EntryStatus entry={e} />
                                </li>
                            ))}
                        </ul>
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
