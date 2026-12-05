import { data, Form, Link, redirect, useNavigation } from 'react-router'
import { AuthLayout } from '~/components/AuthLayout.jsx'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { Alert, Button, Field } from '~/components/ui.jsx'
import { assertSameOrigin } from '~/lib/request.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { sha256 } from '~/lib/crypto.server.js'
import { checkPasswordStrength, hashPassword } from '~/lib/password.server.js'
import { destroyUserSessions } from '~/lib/session.server.js'
import { logActivity } from '~/lib/activity.server.js'

export const meta = () => [{ title: 'Nouveau mot de passe · APCS' }]

async function findReset(token) {
  return getDb()
    .select({ resetId: schema.passwordResets.id, user: schema.users })
    .from(schema.passwordResets)
    .innerJoin(schema.users, eq(schema.passwordResets.userId, schema.users.id))
    .where(and(
      eq(schema.passwordResets.id, await sha256(token)),
      isNull(schema.passwordResets.usedAt),
      gt(schema.passwordResets.expiresAt, Date.now()),
    ))
    .get()
}

export async function loader({ params }) {
  const row = await findReset(params.token)
  return { valide: !!row, nom: row?.user.name ?? null }
}

export async function action({ request, params }) {
  assertSameOrigin(request)
  const row = await findReset(params.token)
  if (!row) return data({ error: 'Ce lien n’est plus valable. Demandez-en un nouveau à un administrateur.' }, { status: 400 })

  const form = await request.formData()
  const password = String(form.get('password') ?? '')
  const confirm = String(form.get('confirm') ?? '')
  const weak = checkPasswordStrength(password)
  if (weak) return data({ error: weak }, { status: 400 })
  if (password !== confirm) return data({ error: 'Les deux mots de passe ne sont pas identiques.' }, { status: 400 })

  const db = getDb()
  const now = Date.now()
  await db.update(schema.users).set({ passwordHash: await hashPassword(password), updatedAt: now }).where(eq(schema.users.id, row.user.id))
  await db.update(schema.passwordResets).set({ usedAt: now }).where(eq(schema.passwordResets.id, row.resetId))
  await destroyUserSessions(row.user.id)
  await logActivity(request, { user: row.user, action: 'auth.password_reset', entityType: 'user', entityId: row.user.id, summary: `${row.user.name} a choisi un nouveau mot de passe` })
  throw redirect('/admin/connexion?reinit=1')
}

export default function Reinitialiser({ loaderData, actionData }) {
  const busy = useNavigation().state === 'submitting'
  if (!loaderData.valide) {
    return (
      <AuthLayout title="Lien expiré">
        <Alert type="erreur">Ce lien de réinitialisation n’est plus valable (déjà utilisé ou expiré). Demandez-en un nouveau à un administrateur.</Alert>
        <p className="mt-6"><Link to="/admin/connexion" className="font-bold text-bleu underline underline-offset-4">Retour à la connexion</Link></p>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout title="Choisir un nouveau mot de passe">
      <p className="mb-5">Bonjour {loaderData.nom}, choisissez votre nouveau mot de passe.</p>
      {actionData?.error && <div className="mb-5"><Alert type="erreur">{actionData.error}</Alert></div>}
      <Form method="post" className="flex flex-col gap-5">
        <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" required hint="10 caractères minimum." />
        <Field label="Confirmer le mot de passe" name="confirm" type="password" autoComplete="new-password" required />
        <Button type="submit" disabled={busy} className="mt-2 w-full">{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
      </Form>
    </AuthLayout>
  )
}
