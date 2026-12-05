import { data, Form, Link, redirect, useNavigation } from 'react-router'
import { count, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requirePermission } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { ADMIN_ROLE, DEFAULT_ROLE, PERMISSIONS, PERMISSION_IDS } from '~/lib/permissions.js'
import { diff } from '~/lib/diff.js'
import { Alert, Button, Card, Field, PageHeader } from '~/components/ui.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { useUnsavedChanges } from '~/components/useUnsavedChanges.js'

export const meta = ({ loaderData }) => [{ title: `Rôle ${loaderData?.role.name ?? ''} · APCS` }]

async function getRole(id) {
  const role = await getDb().select().from(schema.roles).where(eq(schema.roles.id, id)).get()
  if (!role) throw data('Rôle introuvable.', { status: 404 })
  return role
}

async function countComptes(roleId) {
  return (await getDb().select({ n: count() }).from(schema.users).where(eq(schema.users.roleId, roleId)).get())?.n ?? 0
}

export async function loader({ params, context }) {
  requirePermission(context, 'roles.manage')
  const role = await getRole(params.id)
  return { role, comptes: await countComptes(role.id) }
}

const schemaRole = z.object({
  name: z.string().trim().min(2, 'Nom trop court.').max(40, 'Nom trop long.'),
  description: z.string().trim().max(200, 'Description trop longue.'),
})

export async function action({ request, params, context }) {
  const admin = requirePermission(context, 'roles.manage')
  assertSameOrigin(request)
  const db = getDb()
  const role = await getRole(params.id)
  const form = await request.formData()

  if (form.get('intent') === 'delete') {
    if (role.isSystem) return data({ error: 'Les rôles livrés avec le CMS ne peuvent pas être supprimés.' }, { status: 400 })
    const n = await countComptes(role.id)
    if (n > 0) return data({ error: `Ce rôle est utilisé par ${n} compte${n > 1 ? 's' : ''}. Changez d’abord leur rôle.` }, { status: 400 })
    await db.delete(schema.roles).where(eq(schema.roles.id, role.id))
    await logActivity(request, { user: admin, action: 'role.delete', entityType: 'role', entityId: role.id, summary: `${admin.name} a supprimé le rôle « ${role.name} »` })
    throw redirect('/admin/roles')
  }

  const parsed = schemaRole.safeParse({ name: form.get('name'), description: form.get('description') ?? '' })
  if (!parsed.success) return data({ errors: z.flattenError(parsed.error).fieldErrors }, { status: 400 })
  const permissions = role.id === ADMIN_ROLE
    ? role.permissions // l'administrateur a toujours tout : on ne touche pas à sa liste
    : form.getAll('permissions').map(String).filter((p) => PERMISSION_IDS.includes(p))
  const next = { ...parsed.data, permissions }

  const changes = diff(role, next, ['name', 'description', 'permissions'])
  if (!Object.keys(changes).length) return { ok: 'Aucune modification.' }
  await db.update(schema.roles).set(next).where(eq(schema.roles.id, role.id))
  await logActivity(request, { user: admin, action: 'role.update', entityType: 'role', entityId: role.id, summary: `${admin.name} a modifié le rôle « ${next.name} »`, details: changes })
  return { ok: 'Rôle enregistré.' }
}

const GROUPES = [...new Set(PERMISSIONS.map((p) => p.group))]

export default function Role({ loaderData, actionData }) {
  const { role, comptes } = loaderData
  const busy = useNavigation().state === 'submitting'
  const estAdmin = role.id === ADMIN_ROLE
  const e = actionData?.errors ?? {}
  useActionToast(actionData)
  const { formRef } = useUnsavedChanges()
  return (
    <>
      <p className="mb-4"><Link to="/admin/roles" className="font-bold text-bleu underline underline-offset-4">← Tous les rôles</Link></p>
      <PageHeader title={role.name} description={`${comptes} compte${comptes > 1 ? 's' : ''} avec ce rôle`} />

      <div className="mb-6 flex flex-col gap-3">
        {actionData?.error && <Alert type="erreur">{actionData.error}</Alert>}
        {estAdmin && <Alert type="info">L’administrateur a toujours toutes les permissions. On peut seulement changer son nom et sa description.</Alert>}
        {role.id === DEFAULT_ROLE && <Alert type="info">C’est le rôle donné automatiquement aux nouvelles inscriptions.</Alert>}
      </div>

      <Form method="post" ref={formRef} className="flex flex-col gap-6">
        <Card className="grid gap-5 md:grid-cols-2">
          <Field label="Nom" name="name" defaultValue={role.name} required error={e.name?.[0]} />
          <Field label="Description" name="description" defaultValue={role.description} error={e.description?.[0]} />
        </Card>

        <Card>
          <h2 className="mb-5 text-xl font-extrabold text-marine">Permissions</h2>
          <div className="grid gap-6 md:grid-cols-2">
            {GROUPES.map((g) => (
              <fieldset key={g} className="flex flex-col gap-2">
                <legend className="mb-2 font-extrabold">{g}</legend>
                {PERMISSIONS.filter((p) => p.group === g).map((p) => (
                  <label key={p.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-fond">
                    <input type="checkbox" name="permissions" value={p.id} className="size-5 accent-bleu"
                      defaultChecked={estAdmin || role.permissions.includes(p.id)} disabled={estAdmin} />
                    {p.label}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        </Card>

        <div><Button name="intent" value="update" disabled={busy}>Enregistrer</Button></div>
      </Form>

      {!role.isSystem && (
        <Card className="mt-8 border-danger/40">
          <h2 className="text-lg font-extrabold text-danger">Supprimer ce rôle</h2>
          <Form method="post" className="mt-4" onSubmit={(ev) => { if (!confirm(`Supprimer le rôle « ${role.name} » ?`)) ev.preventDefault() }}>
            <Button variant="danger" name="intent" value="delete" disabled={busy}>Supprimer</Button>
          </Form>
        </Card>
      )}
    </>
  )
}
