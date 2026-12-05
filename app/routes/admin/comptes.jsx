import { Form, Link, useSearchParams } from 'react-router'
import { desc, eq } from 'drizzle-orm'
import { requirePermission } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { USER_STATUS } from '~/lib/permissions.js'
import { Alert, Button, Card, PageHeader, StatusBadge, formatDate } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Comptes · APCS' }]

export async function loader({ request, context }) {
  requirePermission(context, 'users.manage')
  const statut = new URL(request.url).searchParams.get('statut')
  const query = getDb()
    .select({
      id: schema.users.id,
      name: schema.users.name,
      email: schema.users.email,
      status: schema.users.status,
      roleName: schema.roles.name,
      createdAt: schema.users.createdAt,
      lastLoginAt: schema.users.lastLoginAt,
    })
    .from(schema.users)
    .innerJoin(schema.roles, eq(schema.users.roleId, schema.roles.id))
    .orderBy(desc(schema.users.createdAt))
  const comptes = statut && statut in USER_STATUS ? await query.where(eq(schema.users.status, statut)).all() : await query.all()
  return { comptes }
}

// Action rapide depuis la liste : valider une inscription.
export async function action({ request, context }) {
  const admin = requirePermission(context, 'users.manage')
  assertSameOrigin(request)
  const form = await request.formData()
  const id = String(form.get('id') ?? '')
  if (form.get('intent') !== 'approve' || !id) return { error: 'Action inconnue.' }

  const db = getDb()
  const cible = await db.select().from(schema.users).where(eq(schema.users.id, id)).get()
  if (!cible || cible.status !== 'pending') return { error: 'Ce compte n’est plus en attente.' }
  await db.update(schema.users).set({ status: 'active', updatedAt: Date.now() }).where(eq(schema.users.id, id))
  await logActivity(request, {
    user: admin, action: 'user.approve', entityType: 'user', entityId: id,
    summary: `${admin.name} a validé le compte de ${cible.name}`,
    details: { status: { avant: 'pending', apres: 'active' } },
  })
  return { ok: `Le compte de ${cible.name} est validé.` }
}

const FILTRES = [
  { value: '', label: 'Tous' },
  { value: 'pending', label: 'En attente' },
  { value: 'active', label: 'Actifs' },
  { value: 'disabled', label: 'Désactivés' },
]

export default function Comptes({ loaderData, actionData }) {
  const [params] = useSearchParams()
  const actif = params.get('statut') ?? ''
  return (
    <>
      <PageHeader title="Comptes" description="Les bénévoles qui ont accès au back-office." />

      <nav aria-label="Filtrer par statut" className="mb-6 flex flex-wrap gap-2">
        {FILTRES.map((f) => (
          <Link
            key={f.value}
            to={f.value ? `?statut=${f.value}` : '?'}
            aria-current={actif === f.value ? 'page' : undefined}
            className={`min-h-11 rounded-full px-5 py-2.5 font-bold no-underline ${actif === f.value ? 'bg-marine text-white' : 'border-2 border-bordure bg-white text-marine'}`}
          >{f.label}</Link>
        ))}
      </nav>

      {actionData?.ok && <div className="mb-6"><Alert type="succes">{actionData.ok}</Alert></div>}
      {actionData?.error && <div className="mb-6"><Alert type="erreur">{actionData.error}</Alert></div>}

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-left">
          <thead className="border-b border-bordure bg-fond text-sm text-discret">
            <tr>
              <th className="px-5 py-3">Nom</th>
              <th className="px-5 py-3">Rôle</th>
              <th className="px-5 py-3">Statut</th>
              <th className="px-5 py-3">Dernière connexion</th>
              <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-bordure">
            {loaderData.comptes.length === 0 && (
              <tr><td colSpan={5} className="px-5 py-8 text-center text-discret">Aucun compte.</td></tr>
            )}
            {loaderData.comptes.map((c) => (
              <tr key={c.id}>
                <td className="px-5 py-4">
                  <span className="block font-bold">{c.name}</span>
                  <span className="block text-sm text-discret">{c.email}</span>
                </td>
                <td className="px-5 py-4">{c.roleName}</td>
                <td className="px-5 py-4"><StatusBadge status={c.status} label={USER_STATUS[c.status]} /></td>
                <td className="px-5 py-4 text-sm">{formatDate(c.lastLoginAt)}</td>
                <td className="px-5 py-4">
                  <div className="flex flex-wrap justify-end gap-2">
                    {c.status === 'pending' && (
                      <Form method="post">
                        <input type="hidden" name="id" value={c.id} />
                        <Button name="intent" value="approve" className="min-h-10 px-4">Valider</Button>
                      </Form>
                    )}
                    <Link to={`/admin/comptes/${c.id}`} className="inline-flex min-h-10 items-center rounded-full border-2 border-marine px-4 font-bold text-marine no-underline hover:bg-ciel">Modifier</Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}
