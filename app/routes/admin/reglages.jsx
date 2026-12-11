import { data, Form, useNavigation } from 'react-router'
import { requirePermission } from '~/lib/auth.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { mediaMap } from '~/lib/public.server.js'
import { can } from '~/lib/permissions.js'
import { readSettings, saveSettings, withSiteDefaults } from '~/lib/settings.server.js'
import { missingFields, parseFields } from '~/content/fields.js'
import { SITE_SETTINGS } from '~/content/settings.js'
import { Champ, ChampsSection, sections } from '~/components/Champ.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { useUnsavedChanges } from '~/components/useUnsavedChanges.js'
import { Alert, Button, Card, PageHeader } from '~/components/ui.jsx'

// Réglages du site : coordonnées, textes communs, référencement.

export const meta = () => [{ title: 'Réglages · APCS' }]

export async function loader({ context }) {
  const user = requirePermission(context, 'settings.manage')
  const { site } = await readSettings(['site'])
  const valeurs = withSiteDefaults(site?.value)
  return {
    valeurs,
    updatedAt: site?.updatedAt ?? 0,
    medias: await mediaMap(SITE_SETTINGS.filter((f) => f.type === 'image').map((f) => valeurs[f.name])),
    peutEnvoyer: can(user, 'media.upload'),
  }
}

export async function action({ request, context }) {
  const user = requirePermission(context, 'settings.manage')
  assertSameOrigin(request)
  const form = await request.formData()
  const { values, errors } = parseFields(SITE_SETTINGS, form)
  const tout = { ...missingFields(SITE_SETTINGS, values), ...errors }
  if (Object.keys(tout).length) return data({ error: 'Certains champs sont à corriger.', errors: tout }, { status: 400 })
  const r = await saveSettings(request, user, 'site', values, {
    expectedUpdatedAt: Number(form.get('updatedAt') ?? 0),
    label: 'les réglages du site', action: 'settings.update',
    fieldLabels: Object.fromEntries(SITE_SETTINGS.map((f) => [f.name, f.label])),
  })
  return r.error ? data(r, { status: 409 }) : r
}

export default function Reglages({ loaderData, actionData }) {
  const { valeurs, updatedAt, medias, peutEnvoyer } = loaderData
  const busy = useNavigation().state === 'submitting'
  const { formRef } = useUnsavedChanges()
  useActionToast(actionData)
  const e = actionData?.errors ?? {}

  return (
    <>
      <PageHeader title="Réglages" description="Les informations reprises partout sur le site : téléphones, horaires, textes communs.">
        <a href="/" target="_blank" rel="noreferrer" className="font-bold text-bleu underline underline-offset-4">Voir le site ↗</a>
      </PageHeader>

      {actionData?.error && <div className="mb-6"><Alert type="erreur">{actionData.error}</Alert></div>}

      <Form method="post" ref={formRef} noValidate className="flex flex-col gap-6">
        <input type="hidden" name="updatedAt" value={updatedAt} />
        {/* Réaffiché après chaque enregistrement : on voit les valeurs telles qu'enregistrées (email en minuscules…). */}
        <div key={updatedAt} className="flex flex-col gap-6">
        {sections(SITE_SETTINGS).map((sec) => (
          <Card key={sec.nom} className="flex flex-col gap-5">
            <h2 className="text-xl font-extrabold text-marine">{sec.nom}</h2>
            <ChampsSection champs={sec.champs} rendre={(f) => (
              <Champ f={f} name={f.name} value={valeurs[f.name]} medias={medias} error={e[f.name]} peutEnvoyer={peutEnvoyer} />
            )} />
          </Card>
        ))}
        </div>
        <div className="sticky bottom-0 -mx-2 flex flex-wrap items-center gap-4 border-t border-bordure bg-fond/95 px-2 py-4 backdrop-blur">
          <Button type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer les réglages'}</Button>
          <p className="text-sm text-discret">Le site est mis à jour dès l’enregistrement.</p>
        </div>
      </Form>
    </>
  )
}
