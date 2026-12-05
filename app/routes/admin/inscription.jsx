import { data, Form, Link, redirect, useNavigation } from 'react-router'
import { z } from 'zod'
import { AuthLayout } from '~/components/AuthLayout.jsx'
import { Alert, Button, Field } from '~/components/ui.jsx'
import { assertSameOrigin } from '~/lib/request.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { checkPasswordStrength, hashPassword } from '~/lib/password.server.js'
import { createSession, getSessionUser } from '~/lib/session.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { countUsers, findUserByEmail } from '~/lib/users.server.js'
import { ADMIN_ROLE, DEFAULT_ROLE } from '~/lib/permissions.js'

export const meta = () => [{ title: 'Inscription · APCS' }]

export async function loader({ request }) {
  if (await getSessionUser(request)) throw redirect('/admin')
  return { premierCompte: (await countUsers()) === 0 }
}

const schemaInscription = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom (2 caractères minimum).').max(80, 'Nom trop long.'),
  email: z.string().trim().toLowerCase().pipe(z.email('Adresse email invalide.')),
  password: z.string(),
  confirm: z.string(),
})

export async function action({ request }) {
  assertSameOrigin(request)
  const form = Object.fromEntries(await request.formData())
  const values = { name: form.name, email: form.email }
  const parsed = schemaInscription.safeParse(form)
  if (!parsed.success) {
    return data({ errors: z.flattenError(parsed.error).fieldErrors, values }, { status: 400 })
  }
  const { name, email, password, confirm } = parsed.data
  const errors = {}
  const weak = checkPasswordStrength(password)
  if (weak) errors.password = [weak]
  if (password !== confirm) errors.confirm = ['Les deux mots de passe ne sont pas identiques.']
  if (await findUserByEmail(email)) errors.email = ['Un compte existe déjà avec cette adresse email.']
  if (Object.keys(errors).length) return data({ errors, values }, { status: 400 })

  // Le tout premier compte devient administrateur et est actif tout de suite.
  const premier = (await countUsers()) === 0
  const now = Date.now()
  const user = {
    id: crypto.randomUUID(),
    email,
    name,
    passwordHash: await hashPassword(password),
    roleId: premier ? ADMIN_ROLE : DEFAULT_ROLE,
    status: premier ? 'active' : 'pending',
    createdAt: now,
    updatedAt: now,
    lastLoginAt: premier ? now : null,
  }
  await getDb().insert(schema.users).values(user)

  if (premier) {
    await logActivity(request, { user, action: 'auth.register', entityType: 'user', entityId: user.id, summary: `${name} a créé le premier compte administrateur` })
    const cookie = await createSession(request, user.id)
    throw redirect('/admin', { headers: { 'Set-Cookie': cookie } })
  }

  await logActivity(request, { user, action: 'auth.register', entityType: 'user', entityId: user.id, summary: `${name} s’est inscrit (en attente de validation)` })
  throw redirect('/admin/connexion?inscrit=1')
}

export default function Inscription({ loaderData, actionData }) {
  const busy = useNavigation().state === 'submitting'
  const e = actionData?.errors ?? {}
  const v = actionData?.values ?? {}
  return (
    <AuthLayout
      title="Créer un compte"
      footer={<p>Déjà inscrit ? <Link to="/admin/connexion" className="font-bold text-bleu underline underline-offset-4">Se connecter</Link></p>}
    >
      <div className="mb-5">
        {loaderData.premierCompte
          ? <Alert type="info">Aucun compte n’existe encore : celui-ci sera <b>administrateur</b>.</Alert>
          : <Alert type="info">Votre compte devra être validé par un administrateur avant de pouvoir vous connecter.</Alert>}
      </div>
      <Form method="post" className="flex flex-col gap-5" noValidate>
        <Field label="Nom et prénom" name="name" autoComplete="name" required defaultValue={v.name ?? ''} error={e.name?.[0]} />
        <Field label="Adresse email" name="email" type="email" autoComplete="email" required defaultValue={v.email ?? ''} error={e.email?.[0]} />
        <Field label="Mot de passe" name="password" type="password" autoComplete="new-password" required hint="10 caractères minimum." error={e.password?.[0]} />
        <Field label="Confirmer le mot de passe" name="confirm" type="password" autoComplete="new-password" required error={e.confirm?.[0]} />
        <Button type="submit" disabled={busy} className="mt-2 w-full">{busy ? 'Création…' : 'Créer mon compte'}</Button>
      </Form>
    </AuthLayout>
  )
}
