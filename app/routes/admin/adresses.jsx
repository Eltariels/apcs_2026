import { data, Form, Link, useNavigation } from 'react-router'
import { and, asc, desc, eq, inArray, isNull, lte, or } from 'drizzle-orm'
import { requirePermission } from '~/lib/auth.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { getHomePageId } from '~/lib/settings.server.js'
import { saveRedirect } from '~/lib/redirects.server.js'
import { CONTENT_TYPES } from '~/content/types.js'
import { PAGES_FIXES } from '~/content/menus.js'
import { useActionToast } from '~/components/Toast.jsx'
import { Alert, Button, Card, PageHeader, formatDate } from '~/components/ui.jsx'

// Adresses du site : redirections, adresses introuvables, liste de toutes les adresses.

export const meta = () => [{ title: 'Adresses (URL) · APCS' }]

const VUES = [
  { id: 'redirections', label: 'Redirections' },
  { id: 'introuvables', label: 'Adresses introuvables' },
  { id: 'toutes', label: 'Toutes les adresses du site' },
]

export async function loader({ request, context }) {
  requirePermission(context, 'settings.manage')
  const p = new URL(request.url).searchParams
  const vue = VUES.some((v) => v.id === p.get('vue')) ? p.get('vue') : 'redirections'
  const db = getDb()

  const [redirections, introuvables] = await db.batch([
    db.select().from(schema.redirects).orderBy(desc(schema.redirects.createdAt)).limit(500),
    db.select().from(schema.notFound).orderBy(desc(schema.notFound.hits), desc(schema.notFound.lastAt)).limit(200),
  ])

  let adresses = []
  if (vue === 'toutes' || vue === 'redirections') {
    const now = Date.now()
    const enLigne = await db.select({ type: schema.entries.type, slug: schema.entries.slug, title: schema.entries.title, id: schema.entries.id, status: schema.entries.status })
      .from(schema.entries).where(and(isNull(schema.entries.deletedAt), inArray(schema.entries.type, Object.keys(CONTENT_TYPES)),
        or(eq(schema.entries.status, 'published'), eq(schema.entries.status, 'archived'), and(eq(schema.entries.status, 'scheduled'), lte(schema.entries.publishAt, now)))))
      .orderBy(asc(schema.entries.type), asc(schema.entries.title)).all()
    const accueil = await getHomePageId()
    adresses = [
      ...PAGES_FIXES.map((x) => ({ url: x.url, titre: x.label, groupe: 'Rubriques du site' })),
      ...enLigne.filter((e) => e.slug).map((e) => {
        const t = CONTENT_TYPES[e.type]
        return { url: e.id === accueil ? '/' : `${t.public}/${e.slug}`, titre: e.title || 'Sans titre', groupe: t.label,
          admin: `${t.admin}/${e.id}`, archive: e.status === 'archived', accueil: e.id === accueil }
      }),
    ]
  }
  return { vue, redirections, introuvables, adresses, from: p.get('from') ?? '' }
}

export async function action({ request, context }) {
  const user = requirePermission(context, 'settings.manage')
  assertSameOrigin(request)
  const form = await request.formData()
  const intent = String(form.get('intent') ?? '')
  const db = getDb()

  if (intent === 'add') {
    const r = await saveRedirect({ from: String(form.get('from') ?? ''), to: String(form.get('to') ?? ''), note: String(form.get('note') ?? '').trim(), user })
    if (r.error) return data({ error: r.error, valeurs: Object.fromEntries(form) }, { status: 400 })
    await logActivity(request, { user, action: 'redirect.create', entityType: 'redirect', summary: `${user.name} a créé une redirection : ${r.ok}` })
    return r
  }
  if (intent === 'delete') {
    const r = await db.select().from(schema.redirects).where(eq(schema.redirects.id, Number(form.get('id')))).get()
    if (!r) return data({ error: 'Redirection introuvable.' }, { status: 404 })
    await db.delete(schema.redirects).where(eq(schema.redirects.id, r.id))
    await logActivity(request, { user, action: 'redirect.delete', entityType: 'redirect', summary: `${user.name} a supprimé la redirection ${r.fromPath} → ${r.toPath}` })
    return { ok: 'Redirection supprimée.' }
  }
  if (intent === 'ignore') {
    await db.delete(schema.notFound).where(eq(schema.notFound.path, String(form.get('path') ?? '')))
    return { ok: 'Adresse retirée de la liste.' }
  }
  if (intent === 'clear') {
    await db.delete(schema.notFound)
    await logActivity(request, { user, action: 'notfound.clear', summary: `${user.name} a vidé la liste des adresses introuvables` })
    return { ok: 'Liste vidée.' }
  }
  return data({ error: 'Action inconnue.' }, { status: 400 })
}

/** Nom du site d'où vient le visiteur (lien cassé chez quelqu'un d'autre, Google…). */
function provenance(ref) {
  if (!ref) return '—'
  try { return new URL(ref).host } catch { return '—' }
}

export default function Adresses({ loaderData, actionData }) {
  const { vue, redirections, introuvables, adresses, from } = loaderData
  const busy = useNavigation().state === 'submitting'
  useActionToast(actionData)
  const v = actionData?.valeurs ?? {}

  return (
    <>
      <PageHeader title="Adresses (URL)" description="Les adresses des pages du site, et ce qu’il se passe quand une adresse n’existe plus." />

      <nav aria-label="Rubriques" className="mb-6 flex flex-wrap gap-2">
        {VUES.map((x) => (
          <Link key={x.id} to={`?vue=${x.id}`} aria-current={vue === x.id ? 'page' : undefined}
            className={`min-h-11 rounded-full px-4 py-2.5 font-bold no-underline ${vue === x.id ? 'bg-marine text-white' : 'border-2 border-bordure text-marine hover:border-marine'}`}>
            {x.label}
            {x.id === 'introuvables' && introuvables.length > 0 && <span className="ml-2 rounded-full bg-[#F5B83D] px-2 py-0.5 text-xs text-marine">{introuvables.length}</span>}
          </Link>
        ))}
      </nav>

      {actionData?.error && <div className="mb-6"><Alert type="erreur">{actionData.error}</Alert></div>}

      {vue === 'redirections' && (
        <div className="flex flex-col gap-6">
          <Alert type="info">
            Une redirection envoie automatiquement les visiteurs d’une ancienne adresse vers la nouvelle.
            Elles sont créées toutes seules quand une page en ligne change d’adresse ; vous pouvez aussi en ajouter
            (par exemple pour les adresses de l’ancien site).
          </Alert>
          <Card>
            <h2 className="mb-4 text-xl font-extrabold text-marine">Ajouter une redirection</h2>
            <Form method="post" key={actionData?.ok ? redirections.length : 'form'} className="grid gap-4 md:grid-cols-2">
              <input type="hidden" name="intent" value="add" />
              <div className="flex flex-col gap-1.5">
                <label htmlFor="from" className="font-bold">Ancienne adresse</label>
                <input id="from" name="from" required defaultValue={v.from ?? (actionData?.ok ? '' : from)} placeholder="/ancienne-page" aria-describedby="from-aide"
                  className="min-h-12 rounded-xl border-2 border-bordure px-4 text-lg" />
                <p id="from-aide" className="text-sm text-discret">Le chemin, ou l’adresse complète de l’ancien site.</p>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="to" className="font-bold">Nouvelle adresse</label>
                <input id="to" name="to" required list="adresses-connues" defaultValue={v.to ?? ''} placeholder="/adopter" aria-describedby="to-aide"
                  className="min-h-12 rounded-xl border-2 border-bordure px-4 text-lg" />
                <datalist id="adresses-connues">
                  {[...new Map(adresses.map((a) => [a.url, a])).values()].map((a) => <option key={a.url} value={a.url}>{a.titre}</option>)}
                </datalist>
                <p id="to-aide" className="text-sm text-discret">Une page du site (commencez à taper : des suggestions s’affichent) ou une adresse web.</p>
              </div>
              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label htmlFor="note" className="font-bold">Note <span className="font-normal text-discret">(facultatif)</span></label>
                <input id="note" name="note" maxLength={200} defaultValue={v.note ?? ''} placeholder="Ex. : ancienne page « Nos chiens » du blog"
                  className="min-h-12 rounded-xl border-2 border-bordure px-4 text-lg" />
              </div>
              <div><Button type="submit" disabled={busy}>Ajouter la redirection</Button></div>
            </Form>
          </Card>

          <Card className="p-0">
            {redirections.length === 0 ? <p className="p-6 text-discret">Aucune redirection pour l’instant.</p> : (
              <div className="md:overflow-x-auto">
                <table className="block w-full text-left md:table">
                  <caption className="sr-only">Redirections</caption>
                  <thead className="hidden bg-fond text-sm text-discret md:table-header-group">
                    <tr><th scope="col" className="px-4 py-3">Ancienne adresse</th><th scope="col" className="px-4 py-3">Nouvelle adresse</th>
                      <th scope="col" className="px-4 py-3">Utilisée</th><th scope="col" className="px-4 py-3">Origine</th><th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                  <tbody className="block divide-y divide-bordure md:table-row-group">
                    {redirections.map((r) => (
                      <tr key={r.id} className="block px-5 py-4 align-top md:table-row md:p-0">
                        <td className="block py-1 md:table-cell md:px-4 md:py-3 font-semibold break-all"><span className="text-sm font-normal text-discret md:hidden">De : </span>{r.fromPath}</td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3 break-all"><span aria-hidden="true">→ </span><span className="sr-only md:hidden">vers </span>{r.toPath}</td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3 text-sm whitespace-nowrap"><span className="text-discret md:hidden">Utilisée </span>{r.hits} fois{r.lastHitAt && <span className="block text-discret">dernière : {formatDate(r.lastHitAt, false)}</span>}</td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3 text-sm">
                          <span className={`rounded-full px-2.5 py-0.5 font-bold ${r.auto ? 'bg-ciel text-marine' : 'bg-fond text-discret'}`}>{r.auto ? 'Automatique' : 'Ajoutée à la main'}</span>
                          {r.note && <span className="mt-1 block text-discret">{r.note}</span>}
                          <span className="mt-1 block text-discret">{formatDate(r.createdAt, false)}{r.createdBy ? ` · ${r.createdBy}` : ''}</span>
                        </td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3">
                          <div className="flex flex-wrap gap-2">
                            <a href={r.fromPath} target="_blank" rel="noreferrer" className="min-h-10 rounded-full px-3 py-2 text-sm font-bold text-bleu underline underline-offset-4">Tester<span className="sr-only"> {r.fromPath}</span></a>
                            <Form method="post">
                              <input type="hidden" name="id" value={r.id} />
                              <button type="submit" name="intent" value="delete" disabled={busy}
                                onClick={(ev) => { if (!confirm(`Supprimer la redirection ${r.fromPath} → ${r.toPath} ?`)) ev.preventDefault() }}
                                className="min-h-10 rounded-full px-3 text-sm font-bold text-danger hover:bg-danger-fond">Supprimer<span className="sr-only"> {r.fromPath}</span></button>
                            </Form>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {vue === 'introuvables' && (
        <div className="flex flex-col gap-6">
          <Alert type="info">
            Adresses demandées par des visiteurs (ou par Google) mais qui n’existent pas : anciens liens, fautes de frappe…
            Pour les plus visitées, créez une redirection vers la bonne page.
          </Alert>
          <Card className="p-0">
            {introuvables.length === 0 ? <p className="p-6 text-discret">Aucune adresse introuvable. Tout va bien !</p> : (
              <div className="md:overflow-x-auto">
                <table className="block w-full text-left md:table">
                  <caption className="sr-only">Adresses introuvables</caption>
                  <thead className="hidden bg-fond text-sm text-discret md:table-header-group">
                    <tr><th scope="col" className="px-4 py-3">Adresse demandée</th><th scope="col" className="px-4 py-3">Visites</th>
                      <th scope="col" className="px-4 py-3">Dernière fois</th><th scope="col" className="px-4 py-3">Venant de</th><th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                  <tbody className="block divide-y divide-bordure md:table-row-group">
                    {introuvables.map((x) => (
                      <tr key={x.path} className="block px-5 py-4 md:table-row md:p-0">
                        <td className="block py-1 md:table-cell md:px-4 md:py-3 font-semibold break-all">{x.path}</td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3">{x.hits}<span className="md:hidden"> visite{x.hits > 1 ? 's' : ''}</span></td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3 text-sm whitespace-nowrap"><span className="text-discret md:hidden">Dernière fois : </span>{formatDate(x.lastAt)}</td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3 text-sm text-discret">{x.referrer && <span className="md:hidden">Venant de : </span>}{provenance(x.referrer)}</td>
                        <td className="block py-1 md:table-cell md:px-4 md:py-3">
                          <div className="flex flex-wrap gap-2">
                            <Link to={`?vue=redirections&from=${encodeURIComponent(x.path)}`} className="min-h-10 rounded-full bg-bleu px-4 py-2 text-sm font-bold text-white no-underline">Rediriger<span className="sr-only"> {x.path}</span></Link>
                            <Form method="post">
                              <input type="hidden" name="path" value={x.path} />
                              <button type="submit" name="intent" value="ignore" disabled={busy} className="min-h-10 rounded-full px-3 text-sm font-bold text-discret underline underline-offset-4">Ignorer<span className="sr-only"> {x.path}</span></button>
                            </Form>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {introuvables.length > 0 && (
            <Form method="post">
              <Button type="submit" name="intent" value="clear" variant="discret" disabled={busy}
                onClick={(ev) => { if (!confirm('Vider toute la liste des adresses introuvables ?')) ev.preventDefault() }}>Vider la liste</Button>
            </Form>
          )}
        </div>
      )}

      {vue === 'toutes' && (
        <div className="flex flex-col gap-6">
          <Alert type="info">
            Toutes les adresses en ligne. L’adresse d’une page se modifie dans sa fiche (champ « Adresse de la page ») :
            l’ancienne adresse est alors redirigée automatiquement. Google reçoit cette liste via <a href="/sitemap.xml" className="underline">/sitemap.xml</a>.
          </Alert>
          {[...new Set(adresses.map((a) => a.groupe))].map((g) => (
            <Card key={g} className="p-0">
              <h2 className="border-b border-bordure px-5 py-4 text-xl font-extrabold text-marine">{g} <span className="text-base font-semibold text-discret">({adresses.filter((a) => a.groupe === g).length})</span></h2>
              <ul className="divide-y divide-bordure">
                {adresses.filter((a) => a.groupe === g).map((a) => (
                  <li key={a.url + a.titre} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <span>
                      <a href={a.url} target="_blank" rel="noreferrer" className="font-semibold text-bleu break-all">{a.url}</a>
                      <span className="ml-2 text-discret">{a.titre}</span>
                      {a.accueil && <span className="ml-2 rounded-full bg-succes-fond px-2 py-0.5 text-sm font-bold text-succes">Page d’accueil</span>}
                      {a.archive && <span className="ml-2 rounded-full bg-fond px-2 py-0.5 text-sm font-bold text-discret">Archivé</span>}
                    </span>
                    {a.admin && <Link to={a.admin} className="text-sm font-bold text-marine underline underline-offset-4">Modifier<span className="sr-only"> {a.titre}</span></Link>}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
