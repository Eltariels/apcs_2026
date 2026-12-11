import { Form, useNavigation } from 'react-router'
import { requirePermission } from '~/lib/auth.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { CONSERVATION, createBackup, listBackups, runCleanup } from '~/lib/maintenance.server.js'
import { formatSize } from '~/lib/format.js'
import { useActionToast } from '~/components/Toast.jsx'
import { Button, Card, PageHeader, formatDate } from '~/components/ui.jsx'

export const meta = () => [{ title: 'Sauvegardes · APCS' }]

export async function loader({ context }) {
  requirePermission(context, 'settings.manage')
  return { sauvegardes: await listBackups(), conservation: CONSERVATION }
}

export async function action({ request, context }) {
  const user = requirePermission(context, 'settings.manage')
  assertSameOrigin(request)
  const intent = (await request.formData()).get('intent')
  if (intent === 'cleanup') {
    const r = await runCleanup()
    return { ok: `Nettoyage terminé (${r.sessions} session(s) expirée(s), ${r.images} image(s) et ${r.contenus} contenu(s) supprimés de la corbeille).` }
  }
  const nom = await createBackup('manuelle', user)
  return { ok: `Sauvegarde créée : ${nom}` }
}

export default function Sauvegardes({ loaderData, actionData }) {
  const { sauvegardes, conservation } = loaderData
  const busy = useNavigation().state === 'submitting'
  useActionToast(actionData)
  return (
    <>
      <PageHeader title="Sauvegardes" description="Copies complètes de la base de données (comptes, contenus, journal).">
        <Form method="post"><Button name="intent" value="backup" disabled={busy}>{busy ? 'Sauvegarde…' : 'Sauvegarder maintenant'}</Button></Form>
      </PageHeader>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="overflow-x-auto p-0">
          {sauvegardes.length === 0 ? <p className="p-6 text-discret">Aucune sauvegarde pour l’instant.</p> : (
            <table className="w-full text-left">
              <thead className="border-b border-bordure bg-fond text-sm text-discret">
                <tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Taille</th><th className="px-5 py-3"><span className="sr-only">Télécharger</span></th></tr>
              </thead>
              <tbody className="divide-y divide-bordure">
                {sauvegardes.map((s) => (
                  <tr key={s.nom}>
                    <td className="px-5 py-3">{formatDate(s.date)}</td>
                    <td className="px-5 py-3 text-sm">{s.declencheur}</td>
                    <td className="px-5 py-3 text-sm">{formatSize(s.taille)}</td>
                    <td className="px-5 py-3 text-right"><a href={`/admin/sauvegardes/${s.nom}`} className="font-bold text-bleu underline underline-offset-4" download>Télécharger</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="text-sm">
            <h2 className="mb-2 text-lg font-extrabold text-marine">Fonctionnement</h2>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              <li>Une sauvegarde est faite <b>automatiquement chaque lundi</b>.</li>
              <li>Les {conservation.sauvegardes} dernières sont gardées.</li>
              <li>Les photos sont stockées à part (Cloudflare R2) et ne sont pas dans ce fichier.</li>
              <li>Conseil : <b>téléchargez une sauvegarde chaque mois</b> et rangez-la ailleurs (clé USB, Drive de l’asso).</li>
            </ul>
          </Card>
          <Card className="text-sm">
            <h2 className="mb-2 text-lg font-extrabold text-marine">Nettoyage automatique</h2>
            <p>Chaque nuit : sessions expirées, éléments en corbeille depuis plus de {conservation.corbeilleJours} jours, journal d’activité de plus de {conservation.journalActiviteMois} mois, erreurs de plus de {conservation.journalErreursJours} jours.</p>
            <Form method="post" className="mt-3"><Button name="intent" value="cleanup" variant="secondaire" disabled={busy}>Lancer le nettoyage maintenant</Button></Form>
          </Card>
        </div>
      </div>
    </>
  )
}
