import { requirePermission } from '~/lib/auth.server.js'
import { getBackup } from '~/lib/maintenance.server.js'
import { logActivity } from '~/lib/activity.server.js'

// Téléchargement d'une sauvegarde (réservé aux comptes autorisés).
export async function loader({ request, params, context }) {
  const user = requirePermission(context, 'settings.manage')
  const obj = await getBackup(params.nom)
  if (!obj) return new Response('Sauvegarde introuvable.', { status: 404 })
  await logActivity(request, { user, action: 'system.backup_download', summary: `${user.name} a téléchargé la sauvegarde ${params.nom}` })
  return new Response(obj.body, {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${params.nom}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
