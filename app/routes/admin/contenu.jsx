import { useEffect, useState } from 'react'
import { data, Form, Link, redirect, useFetcher, useNavigation } from 'react-router'
import { desc, eq, inArray } from 'drizzle-orm'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { canEdit, createEntry, parseContent, restoreRevision, saveEntry, trashEntries } from '~/lib/content.server.js'
import { actifs, setHomePage } from '~/lib/pages.server.js'
import { getHomePageId, readSettings } from '~/lib/settings.server.js'
import { can } from '~/lib/permissions.js'
import { SEO_FIELDS, serializableType, typeFromAdminUrl } from '~/content/types.js'
import { slugify } from '~/content/slug.js'
import { imagesUsed } from '~/content/fields.js'
import { NOUVEAU } from '~/content/workflow.js'
import { getBlockType } from '~/content/blocks.js'
import { docToText, truncate } from '~/content/richtext.js'
import { msToParisLocal, parisLocalToMs } from '~/lib/dates.js'
import { Champ, ChampsSection, sections } from '~/components/Champ.jsx'
import { BlocksEditor } from '~/components/BlocksEditor.jsx'
import { EntryStatus } from '~/components/EntryStatus.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { useUnsavedChanges } from '~/components/useUnsavedChanges.js'
import { Alert, Button, Card, formatDate } from '~/components/ui.jsx'

// Écran d'édition générique d'un contenu (actualité, chien, page…).

export const meta = ({ loaderData }) => [{ title: `${loaderData?.contenu.title || 'Sans titre'} · ${loaderData?.type.label ?? ''} · APCS` }]

const KIND_LABELS = { save: 'Brouillon', publish: 'Publication', restore: 'Version rétablie' }

export async function loader({ request, params, context }) {
  const user = currentUser(context)
  const type = typeFromAdminUrl(request.url)
  const db = getDb()
  const entry = await db.select().from(schema.entries).where(eq(schema.entries.id, params.id)).get()
  if (!entry || entry.type !== type.id) throw data('Contenu introuvable.', { status: 404 })
  if (entry.deletedAt) throw redirect(`${type.admin}?statut=corbeille`)
  if (!canEdit(user, entry)) throw data('Vous ne pouvez modifier que vos propres contenus.', { status: 403 })

  const contenu = entry.draft ?? entry.data
  const imageIds = [...imagesUsed([...type.fields, ...SEO_FIELDS], contenu, getBlockType).keys()]
  const userIds = [entry.authorId, entry.lastEditorId].filter(Boolean)
  const [medias, personnes, versions] = await db.batch([
    db.select().from(schema.media).where(inArray(schema.media.id, imageIds.length ? imageIds : ['-'])),
    db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(inArray(schema.users.id, userIds.length ? userIds : ['-'])),
    db.select({ id: schema.revisions.id, kind: schema.revisions.kind, title: schema.revisions.title, authorLabel: schema.revisions.authorLabel, createdAt: schema.revisions.createdAt })
      .from(schema.revisions).where(eq(schema.revisions.entryId, entry.id)).orderBy(desc(schema.revisions.createdAt)).limit(15),
  ])
  const noms = Object.fromEntries(personnes.map((p) => [p.id, p.name]))
  const avecBlocs = type.fields.some((f) => f.type === 'blocks')
  return {
    estAccueil: type.id === 'page' ? (await getHomePageId()) === entry.id : false,
    pluginsActifs: avecBlocs ? actifs((await readSettings(['plugins'])).plugins?.value) : [],
    type: serializableType(type),
    entry: {
      // Un contenu jamais enregistré s'affiche comme un brouillon (avec un message).
      id: entry.id, status: entry.status === NOUVEAU ? 'draft' : entry.status, nouveau: entry.status === NOUVEAU,
      slug: entry.slug, version: entry.version,
      publishAt: entry.publishAt, publishedAt: entry.publishedAt, archivedAt: entry.archivedAt,
      updatedAt: entry.updatedAt, enLigne: !!entry.data, modifsNonPubliees: !!entry.data && !!entry.draft,
      auteur: noms[entry.authorId] ?? '—', dernierEditeur: noms[entry.lastEditorId] ?? '—',
    },
    contenu,
    medias: Object.fromEntries(medias.map((m) => [m.id, m])),
    versions,
    droits: { publier: can(user, 'content.publish'), supprimer: can(user, 'content.delete'), creer: can(user, 'content.create'),
      envoyer: can(user, 'media.upload'), reglages: can(user, 'settings.manage') },
  }
}

const AVEC_CONTENU = new Set(['save', 'autosave', 'submit', 'publish', 'schedule', 'preview'])

export async function action({ request, params, context }) {
  const user = currentUser(context)
  const type = typeFromAdminUrl(request.url)
  assertSameOrigin(request)
  const form = await request.formData()
  const intent = String(form.get('intent') ?? '')
  const id = params.id

  if (intent === 'duplicate') {
    const source = await getDb().select().from(schema.entries).where(eq(schema.entries.id, id)).get()
    if (!source) return data({ error: 'Contenu introuvable.' }, { status: 404 })
    const copie = await createEntry(request, user, type.id, { from: source })
    throw redirect(`${type.admin}/${copie.id}`)
  }
  if (intent === 'trash') {
    const r = await trashEntries(request, user, [id], 'trash')
    if (r.error) return data(r, { status: 400 })
    throw redirect(type.admin)
  }
  if (intent === 'set_home' || intent === 'unset_home') {
    if (type.id !== 'page' || !can(user, 'settings.manage')) return data({ error: 'Action impossible.' }, { status: 403 })
    const page = await getDb().select().from(schema.entries).where(eq(schema.entries.id, id)).get()
    if (!page || page.deletedAt) return data({ error: 'Page introuvable.' }, { status: 404 })
    return setHomePage(request, user, page, intent === 'set_home')
  }
  if (intent.startsWith('restore_revision:')) {
    const r = await restoreRevision(request, user, id, intent.split(':')[1])
    return r.error ? data(r, { status: 400 }) : r
  }

  let content
  if (AVEC_CONTENU.has(intent)) {
    const parsed = parseContent(type, form)
    if (Object.keys(parsed.errors).length && intent !== 'autosave') {
      return data({ error: 'Certains champs sont à corriger.', errors: parsed.errors }, { status: 400 })
    }
    content = parsed.content
  }
  const publishAt = intent === 'schedule' ? parisLocalToMs(String(form.get('publishAt') ?? '')) : null
  const r = await saveEntry(request, user, id, {
    intent: intent === 'preview' ? 'save' : intent,
    version: form.get('version'),
    content,
    publishAt,
  })
  if (r.conflict) return data({ conflict: r.conflict }, { status: 409 })
  if (r.error) return data({ error: r.error, errors: r.errors }, { status: 400 })
  if (intent === 'preview') throw redirect(`/admin/apercu/${id}`)
  return { ok: r.ok, version: r.entry.version, savedAt: Date.now() }
}

// Les sauvegardes automatiques ne rechargent pas la page.
export function shouldRevalidate({ formData, defaultShouldRevalidate }) {
  if (formData?.get('intent') === 'autosave') return false
  return defaultShouldRevalidate
}

function heure(ms) {
  return new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short', timeZone: 'Europe/Paris' }).format(new Date(ms))
}

export default function Contenu({ loaderData, actionData }) {
  const { type, entry, contenu, medias, versions, droits, estAccueil, pluginsActifs } = loaderData
  const navigation = useNavigation()
  const busy = navigation.state === 'submitting'
  const autosave = useFetcher()
  const { formRef, dirty, markClean } = useUnsavedChanges()
  useActionToast(actionData)

  const [version, setVersion] = useState(entry.version)
  useEffect(() => setVersion(entry.version), [entry.version])
  const [dernierAuto, setDernierAuto] = useState(/** @type {number | null} */ (null))
  const [titre, setTitre] = useState(contenu.title ?? '')
  const [slug, setSlug] = useState(contenu.slug ?? '')
  const [slugManuel, setSlugManuel] = useState(!!contenu.slug || entry.enLigne)
  const champResume = type.summaryField
  const [seo, setSeo] = useState({ titre: contenu.seoTitle ?? '', desc: contenu.seoDescription ?? '', resume: (champResume && contenu[champResume]) || '' })
  const [programmer, setProgrammer] = useState(false)
  const st = entry.status
  const boutonPrincipal = droits.publier
    ? (st === 'published' || st === 'archived' ? { intent: 'publish', label: 'Mettre à jour le site' } : { intent: 'publish', label: 'Publier maintenant' })
    : (st === 'draft' || st === 'pending' ? { intent: 'submit', label: 'Envoyer en relecture' } : null)

  // Sauvegarde automatique toutes les 30 secondes s'il y a des modifications.
  useEffect(() => {
    const t = setInterval(() => {
      if (!dirty || navigation.state !== 'idle' || autosave.state !== 'idle' || !formRef.current) return
      const fd = new FormData(formRef.current)
      fd.set('intent', 'autosave')
      fd.set('version', String(version))
      autosave.submit(fd, { method: 'post' })
    }, 30000)
    return () => clearInterval(t)
  }, [dirty, navigation.state, autosave, version, formRef])

  useEffect(() => {
    const d = autosave.data
    if (!d) return
    if (d.version) { setVersion(d.version); setDernierAuto(d.savedAt); markClean() }
  }, [autosave.data, markClean])

  const conflit = actionData?.conflict ?? autosave.data?.conflict
  const e = actionData?.errors ?? {}
  const adresse = slugManuel ? slug : slugify(titre)
  const peutPublier = droits.publier
  const s = entry.status
  const texteResume = seo.resume || truncate(docToText(contenu.body ?? null), 155)

  /** Aide + erreur sous un champ. */
  const aide = (f) => (
    <>
      {f.hint && !e[f.name] && <p id={`${f.name}-aide`} className="text-sm text-discret">{f.hint}</p>}
      {e[f.name] && <p id={`${f.name}-aide`} className="font-semibold text-danger">{e[f.name]}</p>}
    </>
  )
  const decrit = (f) => (f.hint || e[f.name] ? `${f.name}-aide` : undefined)
  const obligatoire = (f) => f.required && <span className="font-normal text-discret"> (obligatoire pour publier)</span>

  /** Affiche le bon champ selon son type (le titre a son propre affichage, en grand). */
  const champ = (f) => {
    if (f.name === 'title') return (
      <div key="title" className="flex flex-col gap-1.5">
        <label htmlFor="title" className="font-bold">{f.label}{obligatoire(f)}</label>
        <input id="title" name="title" defaultValue={contenu.title} maxLength={f.max} onChange={(ev) => setTitre(ev.target.value)}
          aria-invalid={e.title ? true : undefined} aria-describedby={decrit(f)}
          className={`min-h-14 rounded-xl border-2 bg-white px-4 text-2xl font-bold ${e.title ? 'border-danger' : 'border-bordure'}`} />
        {aide(f)}
      </div>
    )
    if (f.type === 'blocks') return (
      <BlocksEditor key={f.name} name={f.name} label={f.label} value={contenu[f.name] ?? []} medias={medias} error={e[f.name]}
        peutEnvoyer={droits.envoyer} pluginsActifs={pluginsActifs} />
    )
    return (
      <Champ key={f.name} f={f} name={f.name} value={contenu[f.name]} medias={medias} error={e[f.name]} peutEnvoyer={droits.envoyer}
        onSaisie={f.name === champResume ? (v) => setSeo((x) => ({ ...x, resume: v })) : undefined} />
    )
  }

  return (
    <>
      <p className="mb-4"><Link to={type.admin} className="font-bold text-bleu underline underline-offset-4">← {type.label}</Link></p>

      <div className="mb-5 flex flex-col gap-3">
        {conflit && (
          <Alert type="erreur">
            Attention : {conflit.par} a modifié ce contenu le {formatDate(conflit.le)}, après que vous avez ouvert la page.
            Pour ne pas écraser son travail, votre version n’a pas été enregistrée.{' '}
            <a href="" className="underline">Recharger la page</a> (copiez d’abord vos modifications si besoin).
          </Alert>
        )}
        {actionData?.error && <Alert type="erreur">{actionData.error}</Alert>}
        {entry.nouveau && (
          <Alert type="info">
            {type.feminin ? 'Nouvelle' : 'Nouveau'} {type.singulier} : rien n’est gardé tant que vous n’avez pas cliqué sur
            « Enregistrer le brouillon » ou « Publier maintenant ». Si vous revenez en arrière sans rien remplir, rien n’est créé.
          </Alert>
        )}
      </div>

      <Form method="post" ref={formRef} noValidate className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <input type="hidden" name="version" value={version} />

        {/* Colonne principale : le contenu */}
        <div className="flex min-w-0 flex-col gap-6">
          {sections(type.fields).map((sec, i) => (
          <Card key={sec.nom || i} className="flex flex-col gap-6">
            {/* Pas de titre de section s'il répète le seul champ qu'elle contient (« Son histoire »). */}
            {sec.nom && !(sec.champs.length === 1 && sec.champs[0].label === sec.nom) && <h2 className="text-xl font-extrabold text-marine">{sec.nom}</h2>}
            {i === 0 && type.fields.filter((f) => f.name === 'title').map(champ)}
            {i === 0 && <div className="flex flex-col gap-1.5">
              <label htmlFor="slug" className="font-bold">Adresse de la page</label>
              <div className="flex flex-wrap items-center gap-1 text-discret">
                <span>{type.public}/</span>
                <input id="slug" name="slug" value={adresse} onChange={(ev) => { setSlugManuel(true); setSlug(slugify(ev.target.value) || ev.target.value.toLowerCase()) }}
                  className="min-h-11 min-w-48 flex-1 rounded-lg border-2 border-bordure bg-white px-3 text-encre" aria-describedby="slug-aide" />
              </div>
              <p id="slug-aide" className="text-sm text-discret">
                Remplie automatiquement à partir du titre.{entry.enLigne && ' Attention : la modifier change l’adresse d’une page déjà en ligne.'}
              </p>
              {e.slug && <p className="font-semibold text-danger">{e.slug}</p>}
            </div>}
            <ChampsSection champs={sec.champs.filter((f) => f.name !== 'title')} rendre={champ} />
          </Card>
          ))}

          <Card className="flex flex-col gap-5">
            <div>
              <h2 className="text-xl font-extrabold text-marine">Référencement Google</h2>
              <p className="text-sm text-discret">Facultatif : tout est rempli automatiquement si vous laissez vide.</p>
            </div>
            <div className="rounded-xl border border-bordure bg-fond p-4" aria-label="Aperçu dans Google">
              <p className="text-sm text-[#1a7f37]">apcs.fr{type.public}/{adresse || '…'}</p>
              <p className="text-lg text-[#1a0dab]">{seo.titre || titre || 'Titre de la page'}</p>
              <p className="text-sm text-discret">{seo.desc || texteResume || 'Description de la page…'}</p>
            </div>
            {SEO_FIELDS.map((f) => f.type === 'image' ? <Champ key={f.name} f={f} name={f.name} value={contenu[f.name]} medias={medias} peutEnvoyer={droits.envoyer} /> : (
              <div key={f.name} className="flex flex-col gap-1.5">
                <label htmlFor={f.name} className="font-bold">{f.label}</label>
                {f.type === 'textarea'
                  ? <textarea id={f.name} name={f.name} rows={2} maxLength={f.max} defaultValue={contenu[f.name]} onChange={(ev) => setSeo((x) => ({ ...x, desc: ev.target.value }))} className="rounded-xl border-2 border-bordure bg-white px-4 py-2.5 text-lg" />
                  : <input id={f.name} name={f.name} maxLength={f.max} defaultValue={contenu[f.name]} onChange={(ev) => setSeo((x) => ({ ...x, titre: ev.target.value }))} className="min-h-12 rounded-xl border-2 border-bordure bg-white px-4 text-lg" />}
                <p className="text-sm text-discret">{f.hint} {f.max && `(${f.max} caractères max.)`}</p>
              </div>
            ))}
          </Card>
        </div>

        {/* Écrans moyens et téléphones : les boutons principaux restent toujours à portée de main. */}
        <div className="sticky bottom-0 z-20 -mx-6 flex flex-wrap items-center gap-2 border-t border-bordure bg-white/95 px-6 py-3 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur xl:hidden">
          {boutonPrincipal && <Button name="intent" value={boutonPrincipal.intent} disabled={busy} className="flex-1 sm:flex-none">{boutonPrincipal.label}</Button>}
          <Button name="intent" value="save" variant="secondaire" disabled={busy} className="flex-1 sm:flex-none">Enregistrer le brouillon</Button>
          <a href="#publication" className="ml-auto hidden font-bold text-bleu underline underline-offset-4 sm:inline">Autres options</a>
        </div>

        {/* Colonne de droite : publication */}
        <div className="flex flex-col gap-6 xl:sticky xl:top-4 xl:self-start">
          <Card id="publication" className="flex scroll-mt-4 flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-extrabold text-marine">Publication</h2>
              <EntryStatus entry={entry} />
            </div>
            <div className="text-sm text-discret">
              {s === 'scheduled' && <p>En ligne le <b className="text-encre">{formatDate(entry.publishAt)}</b></p>}
              {s === 'published' && <p>Publié le {formatDate(entry.publishedAt)}</p>}
              {s === 'archived' && <p>Archivé le {formatDate(entry.archivedAt)}</p>}
              {s === 'pending' && <p>En attente de relecture par un éditeur.</p>}
              {!entry.nouveau && <p>Dernière modification : {formatDate(entry.updatedAt)} par {entry.dernierEditeur}</p>}
              {entry.modifsNonPubliees && <p className="mt-1 font-semibold text-alerte">Des modifications ne sont pas encore en ligne.</p>}
              <p className="mt-1" aria-live="polite">
                {autosave.state !== 'idle' ? 'Enregistrement automatique…' : dernierAuto ? `Enregistré automatiquement à ${heure(dernierAuto)}.` : dirty ? 'Modifications non enregistrées.' : ''}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              {/* Bouton principal selon la situation */}
              {peutPublier && (s === 'draft' || s === 'pending') && <Button name="intent" value="publish" disabled={busy}>Publier maintenant</Button>}
              {peutPublier && s === 'scheduled' && <Button name="intent" value="publish" disabled={busy}>Publier maintenant</Button>}
              {peutPublier && (s === 'published' || s === 'archived') && <Button name="intent" value="publish" disabled={busy}>Mettre à jour le site</Button>}
              {!peutPublier && (s === 'draft' || s === 'pending') && <Button name="intent" value="submit" disabled={busy}>Envoyer en relecture</Button>}

              <Button name="intent" value="save" variant="secondaire" disabled={busy}>Enregistrer le brouillon</Button>
              <Button name="intent" value="preview" variant="secondaire" disabled={busy}>Enregistrer et voir l’aperçu</Button>

              {peutPublier && (s === 'draft' || s === 'pending' || s === 'scheduled') && (
                programmer || s === 'scheduled' ? (
                  <div className="mt-2 flex flex-col gap-2 rounded-xl bg-fond p-3">
                    <label htmlFor="publishAt" className="font-bold">Publier automatiquement le :</label>
                    <input id="publishAt" name="publishAt" type="datetime-local" defaultValue={entry.publishAt ? msToParisLocal(entry.publishAt) : ''}
                      className="min-h-12 rounded-xl border-2 border-bordure bg-white px-3" />
                    <Button name="intent" value="schedule" variant="secondaire" disabled={busy}>{s === 'scheduled' ? 'Changer la date' : 'Programmer'}</Button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setProgrammer(true)} className="min-h-11 font-bold text-bleu underline underline-offset-4">Programmer la publication…</button>
                )
              )}
            </div>

            {peutPublier && (s === 'published' || s === 'archived' || s === 'scheduled' || entry.modifsNonPubliees) && (
              <div className="flex flex-col gap-2 border-t border-bordure pt-4">
                {s === 'published' && <Button name="intent" value="archive" variant="secondaire" disabled={busy}>Archiver</Button>}
                {s === 'archived' && <Button name="intent" value="unarchive" variant="secondaire" disabled={busy}>Désarchiver</Button>}
                {entry.modifsNonPubliees && (
                  <Button name="intent" value="discard" variant="discret" disabled={busy}
                    onClick={(ev) => { if (!confirm('Abandonner les modifications non publiées et revenir à la version en ligne ?')) ev.preventDefault() }}>
                    Abandonner les modifications
                  </Button>
                )}
                {(s === 'published' || s === 'archived' || s === 'scheduled') && (
                  <Button name="intent" value="unpublish" variant="discret" disabled={busy}
                    onClick={(ev) => { if (!confirm('Retirer ce contenu du site ? Il redeviendra un brouillon.')) ev.preventDefault() }}>
                    {s === 'scheduled' ? 'Annuler la programmation' : 'Retirer du site'}
                  </Button>
                )}
              </div>
            )}
          </Card>

          {type.id === 'page' && !entry.nouveau && (droits.reglages || estAccueil) && (
            <Card className="flex flex-col gap-3">
              <h2 className="text-lg font-extrabold text-marine">Page d’accueil</h2>
              {estAccueil
                ? <p className="font-semibold text-succes">C’est la page d’accueil du site{entry.enLigne ? '' : ' (pas encore en ligne)'}.</p>
                : <p className="text-sm text-discret">La page affichée quand on arrive sur le site.</p>}
              {droits.reglages && (estAccueil
                ? <Button name="intent" value="unset_home" variant="discret" disabled={busy}>Ne plus l’utiliser comme accueil</Button>
                : <Button name="intent" value="set_home" variant="secondaire" disabled={busy}>En faire la page d’accueil</Button>)}
            </Card>
          )}

          {!entry.nouveau && <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-extrabold text-marine">Historique des versions</h2>
            {versions.length === 0 ? <p className="text-sm text-discret">Aucune version enregistrée pour l’instant.</p> : (
              <ul className="flex flex-col gap-2 text-sm">
                {versions.map((v, i) => (
                  <li key={v.id} className="flex items-center justify-between gap-2 border-b border-bordure pb-2 last:border-0">
                    <span><b>{KIND_LABELS[v.kind] ?? v.kind}</b> · {formatDate(v.createdAt)}<br /><span className="text-discret">{v.authorLabel}</span></span>
                    {i > 0 && (
                      <button type="submit" name="intent" value={`restore_revision:${v.id}`} disabled={busy}
                        onClick={(ev) => { if (!confirm('Remettre cette ancienne version dans le brouillon ? (rien n’est mis en ligne)')) ev.preventDefault() }}
                        className="min-h-10 shrink-0 rounded-full border-2 border-marine px-3 font-bold text-marine hover:bg-ciel">Rétablir</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>}

          {!entry.nouveau && <Card className="flex flex-col gap-2">
            <p className="text-sm text-discret">Créé par {entry.auteur}</p>
            {droits.creer && <Button name="intent" value="duplicate" variant="secondaire" disabled={busy}>Dupliquer</Button>}
            {droits.supprimer && (
              <Button name="intent" value="trash" variant="danger" disabled={busy}
                onClick={(ev) => { if (!confirm('Mettre ce contenu à la corbeille ? Il sera retiré du site.')) ev.preventDefault() }}>
                Mettre à la corbeille
              </Button>
            )}
          </Card>}
        </div>
      </Form>
    </>
  )
}
