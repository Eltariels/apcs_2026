import { data, Form, Link, useNavigation } from 'react-router'
import { and, isNull, like, or, eq } from 'drizzle-orm'
import { requirePermission } from '~/lib/auth.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { mediaMap } from '~/lib/public.server.js'
import { can } from '~/lib/permissions.js'
import { getPluginsState, savePluginConfig, togglePlugin } from '~/lib/plugins.server.js'
import { PLUGINS_SERVER } from '~/plugins/registry.server.js'
import { PLUGINS, getPlugin } from '~/plugins/registry.js'
import { missingFields, parseFields } from '~/content/fields.js'
import { Champ, ChampsSection } from '~/components/Champ.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { Alert, Button, Card, PageHeader } from '~/components/ui.jsx'

// Extensions et plugins : activer, désactiver, régler.

export const meta = () => [{ title: 'Extensions et plugins · APCS' }]

export async function loader({ context }) {
  const user = requirePermission(context, 'plugins.manage')
  const { state, updatedAt } = await getPluginsState()
  const db = getDb()

  // Pages qui utilisent les blocs de chaque extension (pour prévenir avant de la désactiver).
  const usages = {}
  for (const p of PLUGINS) {
    const types = (p.blocks ?? []).map((b) => b.id)
    if (!types.length) { usages[p.id] = []; continue }
    usages[p.id] = await db.select({ id: schema.entries.id, title: schema.entries.title }).from(schema.entries)
      .where(and(eq(schema.entries.type, 'page'), isNull(schema.entries.deletedAt),
        or(...types.flatMap((t) => [like(schema.entries.data, `%"type":"${t}"%`), like(schema.entries.draft, `%"type":"${t}"%`)]))))
      .limit(20).all()
  }
  const imageIds = PLUGINS.flatMap((p) => (p.settings ?? []).filter((f) => f.type === 'image').map((f) => state.config[p.id][f.name]))
  return {
    state, updatedAt, usages,
    medias: await mediaMap(imageIds),
    serveur: Object.fromEntries(PLUGINS.map((p) => [p.id, { nuit: !!PLUGINS_SERVER[p.id]?.daily }])),
    peutEnvoyer: can(user, 'media.upload'),
  }
}

export async function action({ request, context }) {
  const user = requirePermission(context, 'plugins.manage')
  assertSameOrigin(request)
  const form = await request.formData()
  const intent = String(form.get('intent') ?? '')
  const id = String(form.get('id') ?? '')
  const version = Number(form.get('updatedAt') ?? 0)

  if (intent === 'enable' || intent === 'disable') {
    const r = await togglePlugin(request, user, id, intent === 'enable', version)
    return r.error ? data(r, { status: 409 }) : r
  }
  if (intent === 'settings') {
    const plugin = getPlugin(id)
    if (!plugin) return data({ error: 'Extension inconnue.' }, { status: 404 })
    const { values, errors } = parseFields(plugin.settings ?? [], form)
    const tout = { ...missingFields(plugin.settings ?? [], values), ...errors }
    if (Object.keys(tout).length) return data({ error: 'Certains réglages sont à corriger.', errors: tout, id }, { status: 400 })
    const r = await savePluginConfig(request, user, id, values, version)
    return r.error ? data(r, { status: 409 }) : r
  }
  return data({ error: 'Action inconnue.' }, { status: 400 })
}

export default function Extensions({ loaderData, actionData }) {
  const { state, updatedAt, usages, medias, serveur, peutEnvoyer } = loaderData
  const busy = useNavigation().state === 'submitting'
  useActionToast(actionData)

  return (
    <>
      <PageHeader title="Extensions et plugins" description="Des fonctions en plus, à activer selon les besoins de l’association." />
      {actionData?.error && <div className="mb-6"><Alert type="erreur">{actionData.error}</Alert></div>}

      <div className="flex flex-col gap-6">
        {PLUGINS.map((p) => {
          const actif = state.enabled[p.id]
          const ajouts = [
            ...(p.blocks ?? []).map((b) => `Le bloc de page « ${b.label} »`),
            ...(p.site?.avantEntete ? ['Un affichage en haut de toutes les pages du site'] : []),
            ...(p.site?.piedDePage ? ['Un affichage en bas de toutes les pages du site'] : []),
            ...(serveur[p.id]?.nuit ? ['Une vérification automatique chaque nuit'] : []),
          ]
          const pages = usages[p.id] ?? []
          const erreurs = actionData?.id === p.id ? actionData.errors ?? {} : {}
          return (
            <Card key={p.id} className="flex flex-col gap-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-extrabold text-marine">{p.nom}
                    <span className={`ml-3 rounded-full px-3 py-1 align-middle text-sm font-bold ${actif ? 'bg-succes-fond text-succes' : 'bg-fond text-discret'}`}>{actif ? 'Active' : 'Inactive'}</span>
                  </h2>
                  <p className="text-sm text-discret">Version {p.version}{p.auteur ? ` · par ${p.auteur}` : ''}</p>
                </div>
                <Form method="post">
                  <input type="hidden" name="id" value={p.id} />
                  <input type="hidden" name="updatedAt" value={updatedAt} />
                  {actif
                    ? <Button name="intent" value="disable" variant="secondaire" disabled={busy}
                        onClick={(ev) => { if (pages.length && !confirm(`Ses blocs sont utilisés dans ${pages.length} page(s) : ils ne seront plus affichés sur le site. Désactiver quand même ?`)) ev.preventDefault() }}>
                        Désactiver<span className="sr-only"> {p.nom}</span></Button>
                    : <Button name="intent" value="enable" disabled={busy}>Activer<span className="sr-only"> {p.nom}</span></Button>}
                </Form>
              </div>
              <p className="text-lg">{p.description}</p>
              {ajouts.length > 0 && (
                <div>
                  <p className="font-bold">Ce qu’elle ajoute :</p>
                  <ul className="mt-1 list-disc pl-6">{ajouts.map((a) => <li key={a}>{a}</li>)}</ul>
                </div>
              )}
              {pages.length > 0 && (
                <p className={actif ? 'text-discret' : 'font-semibold text-alerte'}>
                  {actif ? 'Utilisée dans : ' : 'Désactivée, mais ses blocs sont encore dans : '}
                  {pages.map((x, i) => <span key={x.id}>{i > 0 && ', '}<Link to={`/admin/pages/${x.id}`} className="underline underline-offset-4">{x.title || 'Sans titre'}</Link></span>)}
                </p>
              )}
              {(p.settings ?? []).length > 0 && (
                <details open={actif || actionData?.id === p.id} className="rounded-xl border border-bordure">
                  <summary className="cursor-pointer px-5 py-4 text-lg font-bold text-marine">Réglages de l’extension</summary>
                  <Form method="post" noValidate className="flex flex-col gap-5 border-t border-bordure p-5" key={updatedAt}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="updatedAt" value={updatedAt} />
                    <ChampsSection champs={p.settings} rendre={(f) => (
                      <Champ f={f} id={`${p.id}-${f.name}`} name={f.name} value={state.config[p.id][f.name]} medias={medias} error={erreurs[f.name]} peutEnvoyer={peutEnvoyer} />
                    )} />
                    <div><Button name="intent" value="settings" disabled={busy}>Enregistrer les réglages</Button></div>
                  </Form>
                </details>
              )}
            </Card>
          )
        })}

        <Card className="bg-fond">
          <h2 className="text-xl font-extrabold text-marine">Pour les développeurs : créer une extension</h2>
          <p className="mt-2">
            Une extension est un dossier dans <code className="rounded bg-white px-1.5">app/plugins/</code>, ajouté au fichier
            <code className="mx-1 rounded bg-white px-1.5">app/plugins/registry.js</code>. Elle peut ajouter des réglages, des blocs de page,
            un affichage sur le site et des tâches de nuit. Le guide complet est dans le fichier README du projet ;
            l’extension « Bandeau d’annonce » sert d’exemple.
          </p>
        </Card>
      </div>
    </>
  )
}
