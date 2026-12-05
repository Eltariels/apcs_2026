import { data, Form, useNavigation } from 'react-router'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { checkPasswordStrength, hashPassword, verifyPassword } from '~/lib/password.server.js'
import { createSession, destroyUserSessions } from '~/lib/session.server.js'
import { findUserByEmail } from '~/lib/users.server.js'
import { diff } from '~/lib/diff.js'
import { Alert, Button, Card, Field, PageHeader } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Mon profil · APCS' }]

export async function loader({ context }) {
  const user = currentUser(context)
  return { user }
}

const schemaProfil = z.object({
  name: z.string().trim().min(2, 'Nom trop court.').max(80, 'Nom trop long.'),
  email: z.string().trim().toLowerCase().pipe(z.email('Adresse email invalide.')),
})

export async function action({ request, context }) {
  const user = currentUser(context)
  assertSameOrigin(request)
  const db = getDb()
  const form = await request.formData()

  if (form.get('intent') === 'password') {
    const actuel = String(form.get('current') ?? '')
    const nouveau = String(form.get('password') ?? '')
    const row = await db.select().from(schema.users).where(eq(schema.users.id, user.id)).get()
    if (!row || !(await verifyPassword(actuel, row.passwordHash))) {
      return data({ form: 'password', error: 'Mot de passe actuel incorrect.' }, { status: 400 })
    }
    const weak = checkPasswordStrength(nouveau)
    if (weak) return data({ form: 'password', error: weak }, { status: 400 })
    if (nouveau !== form.get('confirm')) return data({ form: 'password', error: 'Les deux mots de passe ne sont pas identiques.' }, { status: 400 })

    await db.update(schema.users).set({ passwordHash: await hashPassword(nouveau), updatedAt: Date.now() }).where(eq(schema.users.id, user.id))
    // Déconnecte les autres appareils, puis recrée une session pour celui-ci.
    await destroyUserSessions(user.id)
    const cookie = await createSession(request, user.id)
    await logActivity(request, { user, action: 'profile.password', entityType: 'user', entityId: user.id, summary: `${user.name} a changé son mot de passe` })
    return data({ form: 'password', ok: 'Mot de passe modifié. Vos autres appareils ont été déconnectés.' }, { headers: { 'Set-Cookie': cookie } })
  }

  const parsed = schemaProfil.safeParse(Object.fromEntries(form))
  if (!parsed.success) return data({ form: 'profil', errors: z.flattenError(parsed.error).fieldErrors }, { status: 400 })
  const next = parsed.data
  if (next.email !== user.email && (await findUserByEmail(next.email))) {
    return data({ form: 'profil', errors: { email: ['Cette adresse est déjà utilisée.'] } }, { status: 400 })
  }
  const changes = diff(user, next, ['name', 'email'])
  if (!Object.keys(changes).length) return { form: 'profil', ok: 'Aucune modification.' }
  await db.update(schema.users).set({ ...next, updatedAt: Date.now() }).where(eq(schema.users.id, user.id))
  await logActivity(request, { user: { ...user, ...next }, action: 'profile.update', entityType: 'user', entityId: user.id, summary: `${next.name} a modifié son profil`, details: changes })
  return { form: 'profil', ok: 'Profil enregistré.' }
}

export default function Profil({ loaderData, actionData }) {
  const { user } = loaderData
  const busy = useNavigation().state === 'submitting'
  const p = actionData?.form === 'profil' ? actionData : null
  const m = actionData?.form === 'password' ? actionData : null
  return (
    <>
      <PageHeader title="Mon profil" description={`Rôle : ${user.roleName}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-5 text-xl font-extrabold text-marine">Mes informations</h2>
          {p?.ok && <div className="mb-4"><Alert type="succes">{p.ok}</Alert></div>}
          <Form method="post" className="flex flex-col gap-5" noValidate>
            <Field label="Nom" name="name" defaultValue={user.name} required error={p?.errors?.name?.[0]} />
            <Field label="Adresse email" name="email" type="email" defaultValue={user.email} required error={p?.errors?.email?.[0]} />
            <div><Button name="intent" value="profil" disabled={busy}>Enregistrer</Button></div>
          </Form>
        </Card>
        <Card>
          <h2 className="mb-5 text-xl font-extrabold text-marine">Changer mon mot de passe</h2>
          {m?.ok && <div className="mb-4"><Alert type="succes">{m.ok}</Alert></div>}
          {m?.error && <div className="mb-4"><Alert type="erreur">{m.error}</Alert></div>}
          <Form method="post" className="flex flex-col gap-5">
            <Field label="Mot de passe actuel" name="current" type="password" autoComplete="current-password" required />
            <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" required hint="10 caractères minimum." />
            <Field label="Confirmer le nouveau mot de passe" name="confirm" type="password" autoComplete="new-password" required />
            <div><Button name="intent" value="password" disabled={busy}>Changer le mot de passe</Button></div>
          </Form>
        </Card>
      </div>
    </>
  )
}
