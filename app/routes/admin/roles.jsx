import { data, Form, Link, redirect } from 'react-router'
import { count, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requirePermission } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { listRoles } from '~/lib/users.server.js'
import { ADMIN_ROLE, PERMISSIONS } from '~/lib/permissions.js'
import { Alert, Button, Card, Field, PageHeader } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Rôles · APCS' }]

export async function loader({ context }) {
  requirePermission(context, 'roles.manage')
  const roles = await listRoles()
  const parRole = await getDb().select({ roleId: schema.users.roleId, n: count() }).from(schema.users).groupBy(schema.users.roleId).all()
  const nb = Object.fromEntries(parRole.map((r) => [r.roleId, r.n]))
  return { roles: roles.map((r) => ({ ...r, comptes: nb[r.id] ?? 0 })) }
}

/** Identifiant lisible à partir d'un nom : "Responsable adoptions" → "responsable-adoptions". */
function slugify(name) {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
}

export async function action({ request, context }) {
  const admin = requirePermission(context, 'roles.manage')
  assertSameOrigin(request)
  const form = await request.formData()
  const parsed = z.string().trim().min(2, 'Nom trop court.').max(40, 'Nom trop long.').safeParse(form.get('name'))
  if (!parsed.success) return data({ error: parsed.error.issues[0].message }, { status: 400 })
  const name = parsed.data
  const id = slugify(name)
  if (!id) return data({ error: 'Nom invalide.' }, { status: 400 })
  const db = getDb()
  if (await db.select().from(schema.roles).where(eq(schema.roles.id, id)).get()) {
    return data({ error: 'Un rôle porte déjà ce nom.' }, { status: 400 })
  }
  await db.insert(schema.roles).values({ id, name, description: '', permissions: [], isSystem: false, createdAt: Date.now() })
  await logActivity(request, { user: admin, action: 'role.create', entityType: 'role', entityId: id, summary: `${admin.name} a créé le rôle « ${name} »` })
  throw redirect(`/admin/roles/${id}`)
}

export default function Roles({ loaderData, actionData }) {
  return (
    <>
      <PageHeader title="Rôles" description="Chaque rôle définit ce que ses comptes ont le droit de faire." />
      <div className="grid gap-4">
        {loaderData.roles.map((r) => (
          <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold text-marine">{r.name}</h2>
              <p className="text-discret">{r.description || 'Aucune description.'}</p>
              <p className="mt-1 text-sm font-semibold">
                {r.id === ADMIN_ROLE ? 'Toutes les permissions' : `${r.permissions.length} permission${r.permissions.length > 1 ? 's' : ''} sur ${PERMISSIONS.length}`}
                {' · '}{r.comptes} compte{r.comptes > 1 ? 's' : ''}
              </p>
            </div>
            <Link to={`/admin/roles/${r.id}`} className="inline-flex min-h-11 items-center rounded-full border-2 border-marine px-5 font-bold text-marine no-underline hover:bg-ciel">
              {r.id === ADMIN_ROLE ? 'Voir' : 'Modifier'}
            </Link>
          </Card>
        ))}
      </div>

      <Card className="mt-8">
        <h2 className="mb-4 text-xl font-extrabold text-marine">Créer un rôle</h2>
        {actionData?.error && <div className="mb-4"><Alert type="erreur">{actionData.error}</Alert></div>}
        <Form method="post" className="flex flex-wrap items-end gap-4">
          <Field label="Nom du rôle" name="name" placeholder="Ex. Responsable adoptions" required className="min-w-64 flex-1" />
          <Button type="submit">Créer</Button>
        </Form>
      </Card>
    </>
  )
}
