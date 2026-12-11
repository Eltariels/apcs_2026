import { data, Form, Link, redirect, useNavigation } from 'react-router'
import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { requirePermission } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { randomToken, sha256 } from '~/lib/crypto.server.js'
import { destroyUserSessions } from '~/lib/session.server.js'
import { countActiveAdmins, findUserByEmail, listRoles } from '~/lib/users.server.js'
import { ADMIN_ROLE, USER_STATUS } from '~/lib/permissions.js'
import { diff } from '~/lib/diff.js'
import { Alert, Button, Card, Field, PageHeader, Select, StatusBadge, formatDate } from '~/components/ui.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { useUnsavedChanges } from '~/components/useUnsavedChanges.js'

export const meta = ({ loaderData }) => [{ title: `${loaderData?.compte.name ?? 'Compte'} · APCS` }]

async function getCompte(id) {
  const compte = await getDb().select().from(schema.users).where(eq(schema.users.id, id)).get()
  if (!compte) throw data('Compte introuvable.', { status: 404 })
  return compte
}

export async function loader({ params, context }) {
  const admin = requirePermission(context, 'users.manage')
  const compte = await getCompte(params.id)
  const activite = await getDb().select().from(schema.activityLog)
    .where(eq(schema.activityLog.userId, compte.id))
    .orderBy(desc(schema.activityLog.createdAt)).limit(10).all()
  const { passwordHash, ...sansMotDePasse } = compte
  return { compte: sansMotDePasse, roles: await listRoles(), activite, estMoi: admin.id === compte.id }
}

const schemaCompte = z.object({
  name: z.string().trim().min(2, 'Nom trop court.').max(80, 'Nom trop long.'),
  email: z.string().trim().toLowerCase().pipe(z.email('Adresse email invalide.')),
  roleId: z.string().min(1),
  status: z.enum(['pending', 'active', 'disabled']),
})

export async function action({ request, params, context }) {
  const admin = requirePermission(context, 'users.manage')
  assertSameOrigin(request)
  const db = getDb()
  const compte = await getCompte(params.id)
  const form = await request.formData()
  const intent = form.get('intent')
  const estMoi = admin.id === compte.id

  // --- Lien de réinitialisation du mot de passe ---------------------------
  if (intent === 'reset_link') {
    const token = randomToken()
    const now = Date.now()
    await db.insert(schema.passwordResets).values({
      id: await sha256(token), userId: compte.id, createdBy: admin.id, expiresAt: now + 24 * 3600 * 1000, createdAt: now,
    })
    await logActivity(request, {
      user: admin, action: 'user.reset_link', entityType: 'user', entityId: compte.id,
      summary: `${admin.name} a créé un lien de réinitialisation pour ${compte.name}`,
    })
    const lien = new URL(`/admin/reinitialiser/${token}`, request.url).toString()
    return { lien }
  }

  // --- Suppression ---------------------------------------------------------
  if (intent === 'delete') {
    if (estMoi) return data({ error: 'Vous ne pouvez pas supprimer votre propre compte.' }, { status: 400 })
    if (compte.roleId === ADMIN_ROLE && compte.status === 'active' && (await countActiveAdmins(compte.id)) === 0) {
      return data({ error: 'Impossible : c’est le dernier administrateur actif.' }, { status: 400 })
    }
    await db.delete(schema.users).where(eq(schema.users.id, compte.id))
    await logActivity(request, {
      user: admin, action: 'user.delete', entityType: 'user', entityId: compte.id,
      summary: `${admin.name} a supprimé le compte de ${compte.name} (${compte.email})`,
      details: { name: compte.name, email: compte.email, roleId: compte.roleId },
    })
    throw redirect('/admin/comptes')
  }

  // --- Modification --------------------------------------------------------
  const values = Object.fromEntries(form)
  const parsed = schemaCompte.safeParse(values)
  if (!parsed.success) return data({ errors: z.flattenError(parsed.error).fieldErrors }, { status: 400 })
  const next = parsed.data

  const roles = await listRoles()
  if (!roles.some((r) => r.id === next.roleId)) return data({ error: 'Rôle inconnu.' }, { status: 400 })
  if (next.email !== compte.email && (await findUserByEmail(next.email))) {
    return data({ errors: { email: ['Cette adresse est déjà utilisée par un autre compte.'] } }, { status: 400 })
  }
  if (estMoi && (next.roleId !== compte.roleId || next.status !== compte.status)) {
    return data({ error: 'Vous ne pouvez pas changer votre propre rôle ni votre statut (demandez à un autre administrateur).' }, { status: 400 })
  }
  const perdAdmin = compte.roleId === ADMIN_ROLE && compte.status === 'active' && (next.roleId !== ADMIN_ROLE || next.status !== 'active')
  if (perdAdmin && (await countActiveAdmins(compte.id)) === 0) {
    return data({ error: 'Impossible : c’est le dernier administrateur actif.' }, { status: 400 })
  }

  const changes = diff(compte, next, ['name', 'email', 'roleId', 'status'])
  if (!Object.keys(changes).length) return { ok: 'Aucune modification.' }

  await db.update(schema.users).set({ ...next, updatedAt: Date.now() }).where(eq(schema.users.id, compte.id))
  if (next.status !== 'active') await destroyUserSessions(compte.id)

  let actionLog = 'user.update'
  let resume = `${admin.name} a modifié le compte de ${next.name}`
  if (changes.status) {
    if (next.status === 'disabled') { actionLog = 'user.disable'; resume = `${admin.name} a désactivé le compte de ${next.name}` }
    else if (next.status === 'active' && compte.status === 'pending') { actionLog = 'user.approve'; resume = `${admin.name} a validé le compte de ${next.name}` }
    else if (next.status === 'active') { actionLog = 'user.enable'; resume = `${admin.name} a réactivé le compte de ${next.name}` }
  }
  await logActivity(request, { user: admin, action: actionLog, entityType: 'user', entityId: compte.id, summary: resume, details: changes })
  return { ok: 'Compte enregistré.' }
}

export default function Compte({ loaderData, actionData }) {
  const { compte, roles, activite, estMoi } = loaderData
  const busy = useNavigation().state === 'submitting'
  const e = actionData?.errors ?? {}
  useActionToast(actionData)
  const { formRef } = useUnsavedChanges()
  return (
    <>
      <p className="mb-4"><Link to="/admin/comptes" className="font-bold text-bleu underline underline-offset-4">← Tous les comptes</Link></p>
      <PageHeader title={compte.name} description={compte.email}>
        <StatusBadge status={compte.status} label={USER_STATUS[compte.status]} />
      </PageHeader>

      <div className="mb-6 flex flex-col gap-3">
        {actionData?.error && <Alert type="erreur">{actionData.error}</Alert>}
        {actionData?.lien && (
          <Alert type="info">
            <p>Lien valable 24 h, à transmettre à {compte.name} (SMS, WhatsApp…). Il ne sera plus affiché ensuite.</p>
            <input readOnly value={actionData.lien} onFocus={(ev) => ev.currentTarget.select()} aria-label="Lien de réinitialisation"
              className="mt-3 min-h-12 w-full rounded-xl border-2 border-bordure bg-white px-4 font-mono text-sm text-encre" />
          </Alert>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <h2 className="mb-5 text-xl font-extrabold text-marine">Informations</h2>
          <Form method="post" ref={formRef} className="flex flex-col gap-5" noValidate>
            <Field label="Nom" name="name" defaultValue={compte.name} required error={e.name?.[0]} />
            <Field label="Adresse email" name="email" type="email" defaultValue={compte.email} required error={e.email?.[0]} />
            <Select label="Rôle" name="roleId" defaultValue={compte.roleId} disabled={estMoi}
              options={roles.map((r) => ({ value: r.id, label: r.name }))} />
            <Select label="Statut" name="status" defaultValue={compte.status} disabled={estMoi}
              options={Object.entries(USER_STATUS).map(([value, label]) => ({ value, label }))} />
            {estMoi && (
              <>
                <input type="hidden" name="roleId" value={compte.roleId} />
                <input type="hidden" name="status" value={compte.status} />
                <p className="text-sm text-discret">C’est votre compte : votre rôle et votre statut ne peuvent être changés que par un autre administrateur.</p>
              </>
            )}
            <div><Button name="intent" value="update" disabled={busy}>Enregistrer</Button></div>
          </Form>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <h2 className="text-lg font-extrabold text-marine">Mot de passe oublié</h2>
            <p className="mt-2 text-sm text-discret">Crée un lien pour que la personne choisisse un nouveau mot de passe.</p>
            <Form method="post" className="mt-4"><Button variant="secondaire" name="intent" value="reset_link" disabled={busy}>Créer un lien</Button></Form>
          </Card>
          <Card>
            <dl className="grid gap-3 text-sm">
              <div><dt className="text-discret">Inscrit le</dt><dd className="font-semibold">{formatDate(compte.createdAt)}</dd></div>
              <div><dt className="text-discret">Dernière connexion</dt><dd className="font-semibold">{formatDate(compte.lastLoginAt)}</dd></div>
            </dl>
          </Card>
          {!estMoi && (
            <Card className="border-danger/40">
              <h2 className="text-lg font-extrabold text-danger">Supprimer le compte</h2>
              <p className="mt-2 text-sm text-discret">Définitif. Son historique reste visible dans le journal.</p>
              <Form method="post" className="mt-4" onSubmit={(ev) => { if (!confirm(`Supprimer définitivement le compte de ${compte.name} ?`)) ev.preventDefault() }}>
                <Button variant="danger" name="intent" value="delete" disabled={busy}>Supprimer</Button>
              </Form>
            </Card>
          )}
        </div>
      </div>

      {activite.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-4 text-xl font-extrabold text-marine">Dernières actions de ce compte</h2>
          <ul className="divide-y divide-bordure">
            {activite.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 py-3">
                <span>{a.summary}</span><span className="text-sm text-discret">{formatDate(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
