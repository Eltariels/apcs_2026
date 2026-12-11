import { useState } from 'react'
import { data, Form, useNavigation } from 'react-router'
import { and, asc, eq, isNull, or } from 'drizzle-orm'
import { requirePermission } from '~/lib/auth.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { readSettings, saveSettings } from '~/lib/settings.server.js'
import { cleanMenus, DEFAULT_MENUS, MENUS, PAGES_FIXES, withMenuDefaults } from '~/content/menus.js'
import { useActionToast } from '~/components/Toast.jsx'
import { useUnsavedChanges } from '~/components/useUnsavedChanges.js'
import { Alert, Button, Card, PageHeader } from '~/components/ui.jsx'

// Menus du site : liens du haut de page et du bas de page.

export const meta = () => [{ title: 'Menus · APCS' }]

export async function loader({ context }) {
  requirePermission(context, 'settings.manage')
  const [{ menus }, pages] = await Promise.all([
    readSettings(['menus']),
    getDb().select({ title: schema.entries.title, slug: schema.entries.slug, status: schema.entries.status }).from(schema.entries)
      .where(and(eq(schema.entries.type, 'page'), isNull(schema.entries.deletedAt),
        or(eq(schema.entries.status, 'published'), eq(schema.entries.status, 'scheduled'), eq(schema.entries.status, 'archived'))))
      .orderBy(asc(schema.entries.title)).all(),
  ])
  return {
    menus: withMenuDefaults(menus?.value),
    updatedAt: menus?.updatedAt ?? 0,
    destinations: [
      ...PAGES_FIXES.map((p) => ({ url: p.url, label: p.label, groupe: 'Rubriques du site' })),
      ...pages.filter((p) => p.slug).map((p) => ({ url: `/${p.slug}`, label: p.title || 'Sans titre', groupe: 'Pages' })),
    ],
  }
}

export async function action({ request, context }) {
  const user = requirePermission(context, 'settings.manage')
  assertSameOrigin(request)
  const form = await request.formData()
  const brut = form.get('intent') === 'reset' ? DEFAULT_MENUS : form.get('menus')
  const { value, errors } = cleanMenus(brut)
  if (errors.length) return data({ error: errors.join(' ') }, { status: 400 })
  const r = await saveSettings(request, user, 'menus', value, {
    expectedUpdatedAt: Number(form.get('updatedAt') ?? 0),
    label: 'les menus du site', action: 'menus.update',
    fieldLabels: Object.fromEntries(MENUS.map((m) => [m.id, m.label])),
  })
  if (r.error) return data(r, { status: 409 })
  return { ...r, ok: form.get('intent') === 'reset' ? 'Menus remis comme au départ.' : 'Menus enregistrés. Le site est à jour.' }
}

export default function Menus({ loaderData, actionData }) {
  const { menus, updatedAt, destinations } = loaderData
  const busy = useNavigation().state === 'submitting'
  const { formRef } = useUnsavedChanges()
  useActionToast(actionData)

  return (
    <>
      <PageHeader title="Menus" description="Les liens affichés en haut et en bas de chaque page du site.">
        <a href="/" target="_blank" rel="noreferrer" className="font-bold text-bleu underline underline-offset-4">Voir le site ↗</a>
      </PageHeader>
      {actionData?.error && <div className="mb-6"><Alert type="erreur">{actionData.error}</Alert></div>}

      <Form method="post" ref={formRef} noValidate className="flex flex-col gap-6">
        <input type="hidden" name="updatedAt" value={updatedAt} />
        <EditeurMenus key={updatedAt} initial={menus} destinations={destinations} />
        <div className="sticky bottom-0 -mx-2 flex flex-wrap items-center gap-4 border-t border-bordure bg-fond/95 px-2 py-4 backdrop-blur">
          <Button type="submit" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer les menus'}</Button>
          <Button type="submit" name="intent" value="reset" variant="discret" disabled={busy}
            onClick={(ev) => { if (!confirm('Remettre les menus comme au départ ? Vos changements seront perdus.')) ev.preventDefault() }}>
            Remettre les menus de départ
          </Button>
        </div>
      </Form>
    </>
  )
}

/** Les deux menus, modifiables ; le résultat part en JSON dans le champ « menus ». */
function EditeurMenus({ initial, destinations }) {
  const [menus, setMenus] = useState(initial)
  const connues = new Set(destinations.map((d) => d.url))

  const maj = (id, calcul) => setMenus((m) => ({ ...m, [id]: calcul(m[id]) }))
  const changer = (id, i, champ, v) => maj(id, (l) => l.map((x, j) => (j === i ? { ...x, [champ]: v } : x)))
  const deplacer = (id, i, d) => maj(id, (l) => {
    const j = i + d
    if (j < 0 || j >= l.length) return l
    const c = [...l];
    [c[i], c[j]] = [c[j], c[i]]
    return c
  })

  return (
    <>
      <input type="hidden" name="menus" value={JSON.stringify(menus)} />
      {MENUS.map((m) => (
        <Card key={m.id} className="flex flex-col gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-marine">{m.label}</h2>
            <p className="text-sm text-discret">{m.hint}</p>
          </div>

          {/* Aperçu du menu tel qu'il apparaîtra */}
          <div aria-label={`Aperçu : ${m.label}`} className="flex min-h-12 flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-fond px-4 py-3 text-lg font-semibold">
            <span className="text-sm font-bold text-discret uppercase">Aperçu</span>
            {menus[m.id].length === 0 ? <span className="text-discret">(menu vide)</span>
              : menus[m.id].map((l, i) => <span key={i} className={l.label ? 'text-encre' : 'text-discret'}>{l.label || 'sans texte'}</span>)}
          </div>

          <ol className="flex flex-col gap-3">
            {menus[m.id].map((lien, i) => {
              const autre = !connues.has(lien.url)
              const n = i + 1
              return (
                <li key={i} className="grid gap-3 rounded-xl border-2 border-bordure bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto]">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor={`${m.id}-${i}-label`} className="font-bold">Texte du lien {n}</label>
                    <input id={`${m.id}-${i}-label`} value={lien.label} maxLength={40} onChange={(e) => changer(m.id, i, 'label', e.target.value)}
                      className="min-h-12 w-full min-w-0 rounded-xl border-2 border-bordure px-4 text-lg" />
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <label htmlFor={`${m.id}-${i}-dest`} className="font-bold">Destination</label>
                    <select id={`${m.id}-${i}-dest`} value={autre ? '__autre' : lien.url}
                      onChange={(e) => {
                        const v = e.target.value
                        const d = destinations.find((x) => x.url === v)
                        maj(m.id, (l) => l.map((x, j) => (j === i ? { label: x.label || d?.label || '', url: v === '__autre' ? '' : v } : x)))
                      }}
                      className="min-h-12 w-full min-w-0 rounded-xl border-2 border-bordure bg-white px-3 text-lg">
                      {['Rubriques du site', 'Pages'].map((g) => (
                        <optgroup key={g} label={g}>
                          {destinations.filter((d) => d.groupe === g).map((d) => <option key={d.url} value={d.url}>{d.label}</option>)}
                        </optgroup>
                      ))}
                      <option value="__autre">Autre adresse (site web, téléphone…)</option>
                    </select>
                    {autre && (
                      <>
                        <label htmlFor={`${m.id}-${i}-url`} className="sr-only">Adresse du lien {n}</label>
                        <input id={`${m.id}-${i}-url`} value={lien.url} placeholder="https://… ou 06 80 24 86 54" onChange={(e) => changer(m.id, i, 'url', e.target.value)}
                          className="min-h-12 w-full min-w-0 rounded-xl border-2 border-bordure px-4 text-lg" />
                        {lien.url.startsWith('/') && <p className="text-sm font-semibold text-alerte">Cette page n’est pas (ou plus) en ligne.</p>}
                      </>
                    )}
                  </div>
                  <div className="flex gap-1 sm:col-span-2 sm:justify-end xl:col-span-1 xl:mt-8">
                    <button type="button" onClick={() => deplacer(m.id, i, -1)} disabled={i === 0} aria-label={`Monter le lien ${n}`}
                      className="min-h-12 min-w-12 rounded-lg font-bold text-marine hover:bg-ciel disabled:opacity-30">↑</button>
                    <button type="button" onClick={() => deplacer(m.id, i, 1)} disabled={i === menus[m.id].length - 1} aria-label={`Descendre le lien ${n}`}
                      className="min-h-12 min-w-12 rounded-lg font-bold text-marine hover:bg-ciel disabled:opacity-30">↓</button>
                    <button type="button" onClick={() => maj(m.id, (l) => l.filter((_, j) => j !== i))}
                      className="min-h-12 rounded-lg px-3 font-bold text-danger hover:bg-danger-fond">Retirer</button>
                  </div>
                </li>
              )
            })}
          </ol>
          {menus[m.id].length < m.max
            ? (
              <button type="button" onClick={() => maj(m.id, (l) => [...l, { label: '', url: destinations[0].url }])}
                className="flex min-h-14 items-center justify-center rounded-xl border-2 border-dashed border-bordure bg-white font-bold text-bleu hover:border-bleu">
                + Ajouter un lien
              </button>
            )
            : <p className="text-sm text-discret">Ce menu a atteint {m.max} liens, le maximum pour rester lisible.</p>}
        </Card>
      ))}
    </>
  )
}
