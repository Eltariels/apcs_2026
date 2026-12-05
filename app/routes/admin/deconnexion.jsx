import { redirect } from 'react-router'
import { assertSameOrigin } from '~/lib/request.server.js'
import { destroySession, getSessionUser } from '~/lib/session.server.js'
import { logActivity } from '~/lib/activity.server.js'

// La déconnexion se fait par un formulaire POST (pas un simple lien),
// pour qu'un site tiers ne puisse pas déconnecter un bénévole.
export async function loader() {
  throw redirect('/admin')
}

export async function action({ request }) {
  assertSameOrigin(request)
  const user = await getSessionUser(request)
  if (user) {
    await logActivity(request, { user, action: 'auth.logout', entityType: 'user', entityId: user.id, summary: `${user.name} s’est déconnecté` })
  }
  const cookie = await destroySession(request)
  throw redirect('/admin/connexion', { headers: { 'Set-Cookie': cookie } })
}
