import { data, Form, Link, redirect, useNavigation } from 'react-router'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { AuthLayout } from '~/components/AuthLayout.jsx'
import { Alert, Button, Field } from '~/components/ui.jsx'
import { assertSameOrigin } from '~/lib/request.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { dummyVerify, hashPassword, needsRehash, verifyPassword } from '~/lib/password.server.js'
import { createSession, getSessionUser } from '~/lib/session.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { tooManyLoginFailures } from '~/lib/auth.server.js'
import { findUserByEmail } from '~/lib/users.server.js'

export const meta = () => [{ title: 'Connexion · APCS' }]

/** Seules les adresses de l'admin sont acceptées comme retour (pas de redirection ouverte). */
function safeReturn(value) {
  return typeof value === 'string' && value.startsWith('/admin') && !value.startsWith('//') ? value : '/admin'
}

export async function loader({ request }) {
  const url = new URL(request.url)
  if (await getSessionUser(request)) throw redirect(safeReturn(url.searchParams.get('retour')))
  return {
    retour: safeReturn(url.searchParams.get('retour')),
    inscrit: url.searchParams.has('inscrit'),
    reinit: url.searchParams.has('reinit'),
  }
}

const schemaConnexion = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Adresse email invalide.')),
  password: z.string().min(1, 'Saisissez votre mot de passe.'),
})

export async function action({ request }) {
  assertSameOrigin(request)
  const form = Object.fromEntries(await request.formData())
  const retour = safeReturn(form.retour)
  const parsed = schemaConnexion.safeParse(form)
  if (!parsed.success) {
    return data({ error: parsed.error.issues[0].message, email: form.email }, { status: 400 })
  }
  const { email, password } = parsed.data

  if (await tooManyLoginFailures(request, email)) {
    return data({ error: 'Trop de tentatives. Patientez 15 minutes avant de réessayer.', email }, { status: 429 })
  }

  const user = await findUserByEmail(email)
  const ok = user ? await verifyPassword(password, user.passwordHash) : await dummyVerify()

  if (!user || !ok) {
    await logActivity(request, {
      action: 'auth.login_failed',
      userLabel: email,
      entityType: 'user',
      entityId: email,
      summary: `Échec de connexion pour ${email}`,
    })
    return data({ error: 'Email ou mot de passe incorrect.', email }, { status: 400 })
  }

  if (user.status === 'pending') {
    return data({ error: 'Votre compte attend la validation d’un administrateur.', email }, { status: 403 })
  }
  if (user.status === 'disabled') {
    return data({ error: 'Ce compte est désactivé. Contactez un administrateur.', email }, { status: 403 })
  }

  const db = getDb()
  const updates = { lastLoginAt: Date.now() }
  if (needsRehash(user.passwordHash)) updates.passwordHash = await hashPassword(password)
  await db.update(schema.users).set(updates).where(eq(schema.users.id, user.id))

  const cookie = await createSession(request, user.id)
  await logActivity(request, { user, action: 'auth.login', entityType: 'user', entityId: user.id, summary: `${user.name} s’est connecté` })
  throw redirect(retour, { headers: { 'Set-Cookie': cookie } })
}

export default function Connexion({ loaderData, actionData }) {
  const busy = useNavigation().state === 'submitting'
  return (
    <AuthLayout
      title="Se connecter"
      footer={<p>Pas encore de compte ? <Link to="/admin/inscription" className="font-bold text-bleu underline underline-offset-4">S’inscrire</Link></p>}
    >
      <div className="mb-5 flex flex-col gap-3">
        {loaderData.inscrit && <Alert type="succes">Inscription enregistrée. Un administrateur doit maintenant valider votre compte.</Alert>}
        {loaderData.reinit && <Alert type="succes">Mot de passe modifié. Vous pouvez vous connecter.</Alert>}
        {actionData?.error && <Alert type="erreur">{actionData.error}</Alert>}
      </div>
      <Form method="post" className="flex flex-col gap-5">
        <input type="hidden" name="retour" value={loaderData.retour} />
        <Field label="Adresse email" name="email" type="email" autoComplete="email" required defaultValue={actionData?.email ?? ''} />
        <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required />
        <Button type="submit" disabled={busy} className="mt-2 w-full">{busy ? 'Connexion…' : 'Se connecter'}</Button>
      </Form>
      <p className="mt-6 text-sm text-discret">Mot de passe oublié ? Demandez à un administrateur de vous créer un lien de réinitialisation.</p>
    </AuthLayout>
  )
}
