import { useState } from 'react'
import { data, Form, Link, redirect, useNavigation } from 'react-router'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { currentUser } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { assertSameOrigin } from '~/lib/request.server.js'
import { logActivity } from '~/lib/activity.server.js'
import { deleteObjects, getMedia, getUsages, mediaKeys } from '~/lib/media.server.js'
import { can } from '~/lib/permissions.js'
import { diff } from '~/lib/diff.js'
import { formatSize, mediaUrl } from '~/lib/format.js'
import { MediaUploader } from '~/components/MediaUploader.jsx'
import { useActionToast } from '~/components/Toast.jsx'
import { useUnsavedChanges } from '~/components/useUnsavedChanges.js'
import { Alert, Button, Card, Field, PageHeader, formatDate } from '~/components/ui.jsx'

export const meta = ({ loaderData }) => [{ title: `${loaderData?.media.title || 'Image'} · Médiathèque · APCS` }]

async function charger(id) {
  const media = await getMedia(id)
  if (!media) throw data('Image introuvable.', { status: 404 })
  return media
}

export async function loader({ params, context }) {
  const user = currentUser(context)
  const media = await charger(params.id)
  const auteur = media.uploadedBy
    ? await getDb().select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, media.uploadedBy)).get()
    : null
  return {
    media,
    auteur: auteur?.name ?? 'Compte supprimé',
    usages: await getUsages(media.id),
    peutModifier: can(user, 'media.upload'),
    peutSupprimer: can(user, 'media.delete'),
  }
}

const pct = z.coerce.number().min(0).max(100).transform((n) => Math.round(n * 10) / 10)
const schemaInfos = z.object({
  title: z.string().trim().max(120, 'Titre trop long (120 caractères maximum).'),
  alt: z.string().trim().max(250, 'Texte trop long (250 caractères maximum).'),
  focalX: pct,
  focalY: pct,
})

export async function action({ request, params, context }) {
  const user = currentUser(context)
  assertSameOrigin(request)
  const db = getDb()
  const media = await charger(params.id)
  const form = await request.formData()
  const intent = form.get('intent')
  const nom = media.title || media.originalName
  const refuse = () => { throw new Response('Permission refusée.', { status: 403 }) }

  if (intent === 'update') {
    if (!can(user, 'media.upload')) refuse()
    const parsed = schemaInfos.safeParse({
      title: form.get('title') ?? '', alt: form.get('alt') ?? '',
      focalX: form.get('focalX') ?? media.focalX, focalY: form.get('focalY') ?? media.focalY,
    })
    if (!parsed.success) return data({ errors: z.flattenError(parsed.error).fieldErrors }, { status: 400 })
    const changes = diff(media, parsed.data, ['title', 'alt', 'focalX', 'focalY'])
    if (!Object.keys(changes).length) return { ok: 'Aucune modification.' }
    await db.update(schema.media).set({ ...parsed.data, updatedAt: Date.now() }).where(eq(schema.media.id, media.id))
    await logActivity(request, { user, action: 'media.update', entityType: 'media', entityId: media.id, summary: `${user.name} a modifié l’image « ${parsed.data.title || media.originalName} »`, details: changes })
    return { ok: 'Image enregistrée.' }
  }

  if (intent === 'trash') {
    if (!can(user, 'media.delete')) refuse()
    await db.update(schema.media).set({ deletedAt: Date.now() }).where(eq(schema.media.id, media.id))
    await logActivity(request, { user, action: 'media.trash', entityType: 'media', entityId: media.id, summary: `${user.name} a mis l’image « ${nom} » à la corbeille` })
    return { ok: 'Image mise à la corbeille.' }
  }

  if (intent === 'restore') {
    if (!can(user, 'media.delete')) refuse()
    await db.update(schema.media).set({ deletedAt: null }).where(eq(schema.media.id, media.id))
    await logActivity(request, { user, action: 'media.restore', entityType: 'media', entityId: media.id, summary: `${user.name} a restauré l’image « ${nom} »` })
    return { ok: 'Image restaurée.' }
  }

  if (intent === 'delete') {
    if (!can(user, 'media.delete')) refuse()
    if (!media.deletedAt) return data({ error: 'Mettez d’abord l’image à la corbeille.' }, { status: 400 })
    await deleteObjects(mediaKeys(media))
    await db.delete(schema.media).where(eq(schema.media.id, media.id))
    await logActivity(request, {
      user, action: 'media.delete', entityType: 'media', entityId: media.id,
      summary: `${user.name} a supprimé définitivement l’image « ${nom} »`,
      details: { fichier: media.originalName, titre: media.title },
    })
    throw redirect('/admin/medias?corbeille=1')
  }

  return data({ error: 'Action inconnue.' }, { status: 400 })
}

function CopierAdresse({ chemin }) {
  return (
    <button
      type="button"
      className="font-bold text-bleu underline underline-offset-4"
      onClick={async (e) => {
        const bouton = e.currentTarget
        const url = new URL(chemin, window.location.origin).toString()
        try { await navigator.clipboard.writeText(url); bouton.textContent = 'Adresse copiée ✓' } catch { prompt('Adresse de l’image :', url) }
      }}
    >Copier l’adresse de l’image</button>
  )
}

/** Aperçu de deux recadrages pour vérifier le point d'intérêt. */
function ApercuRecadrage({ media, fx, fy }) {
  const src = mediaUrl(media.keyMedium || media.keyLarge)
  return (
    <div className="mt-4 flex flex-wrap gap-3" aria-label="Exemples de recadrage">
      {[['Carré', 'aspect-square w-28'], ['Bandeau', 'aspect-[16/7] w-56']].map(([nom, cls]) => (
        <figure key={nom} className="m-0">
          <img src={src} alt="" className={`${cls} rounded-lg object-cover`} style={{ objectPosition: `${fx}% ${fy}%` }} />
          <figcaption className="mt-1 text-xs text-discret">{nom}</figcaption>
        </figure>
      ))}
    </div>
  )
}

export default function Media({ loaderData, actionData }) {
  const { media, auteur, usages, peutModifier, peutSupprimer } = loaderData
  const busy = useNavigation().state === 'submitting'
  const corbeille = !!media.deletedAt
  const e = actionData?.errors ?? {}
  const [fx, setFx] = useState(media.focalX)
  const [fy, setFy] = useState(media.focalY)
  const { formRef, markDirty } = useUnsavedChanges()
  useActionToast(actionData)

  /** Clic sur l'image : place le point d'intérêt. */
  function placer(ev) {
    if (!peutModifier || corbeille) return
    const r = ev.currentTarget.getBoundingClientRect()
    setFx(Math.round(((ev.clientX - r.left) / r.width) * 1000) / 10)
    setFy(Math.round(((ev.clientY - r.top) / r.height) * 1000) / 10)
    markDirty()
  }

  return (
    <>
      <p className="mb-4">
        <Link to={corbeille ? '/admin/medias?corbeille=1' : '/admin/medias'} className="font-bold text-bleu underline underline-offset-4">
          ← {corbeille ? 'Corbeille' : 'Médiathèque'}
        </Link>
      </p>
      <PageHeader title={media.title || media.originalName} description={corbeille ? `Dans la corbeille depuis le ${formatDate(media.deletedAt)}` : undefined} />

      {actionData?.error && <div className="mb-6"><Alert type="erreur">{actionData.error}</Alert></div>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-6">
          <Card className="bg-fond p-4">
            <div className="flex justify-center">
              <div className={`relative inline-block ${peutModifier && !corbeille ? 'cursor-crosshair' : ''}`} onClick={placer}>
                <img src={mediaUrl(media.keyLarge)} alt={media.alt} className="block max-h-[65vh] w-auto rounded-lg" />
                {peutModifier && !corbeille && (
                  <span aria-hidden="true" className="pointer-events-none absolute size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white shadow-[0_0_0_2px_#0B3447]"
                    style={{ left: `${fx}%`, top: `${fy}%` }} />
                )}
              </div>
            </div>
            {peutModifier && !corbeille && (
              <>
                <p className="mt-3 text-center text-sm text-discret">
                  <b>Point d’intérêt :</b> cliquez sur l’élément important (la tête du chien). Il restera toujours visible quand l’image est recadrée sur le site.
                </p>
                <ApercuRecadrage media={media} fx={fx} fy={fy} />
              </>
            )}
          </Card>

          {peutModifier && !corbeille && (
            <Card>
              <h2 className="mb-5 text-xl font-extrabold text-marine">Informations</h2>
              <Form method="post" ref={formRef} className="flex flex-col gap-5" noValidate>
                <input type="hidden" name="focalX" value={fx} />
                <input type="hidden" name="focalY" value={fy} />
                <Field label="Titre" name="title" defaultValue={media.title} error={e.title?.[0]} hint="Pour retrouver l’image dans la médiathèque." />
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="alt" className="font-bold">Texte alternatif</label>
                  <textarea id="alt" name="alt" rows={3} defaultValue={media.alt}
                    aria-describedby="alt-aide" className="rounded-xl border-2 border-bordure bg-white px-4 py-3 text-lg focus:border-bleu" />
                  <p id="alt-aide" className="text-sm text-discret">
                    Décrivez l’image en une phrase, pour les personnes malvoyantes et pour Google.
                    Ex. : « Orton, colley tricolore, couché dans l’herbe ».
                  </p>
                  {e.alt?.[0] && <p className="font-semibold text-danger">{e.alt[0]}</p>}
                </div>
                <div><Button name="intent" value="update" disabled={busy}>Enregistrer</Button></div>
              </Form>
            </Card>
          )}
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <dl className="grid gap-3 text-sm">
              <div><dt className="text-discret">Fichier d’origine</dt><dd className="font-semibold break-all">{media.originalName}</dd></div>
              <div><dt className="text-discret">Dimensions</dt><dd className="font-semibold">{media.width} × {media.height} px</dd></div>
              <div><dt className="text-discret">Poids</dt><dd className="font-semibold">{formatSize(media.size)} ({media.mime === 'image/webp' ? 'WebP' : 'JPEG'})</dd></div>
              <div><dt className="text-discret">Ajoutée par</dt><dd className="font-semibold">{auteur}, le {formatDate(media.createdAt)}</dd></div>
              {media.updatedAt !== media.createdAt && <div><dt className="text-discret">Modifiée le</dt><dd className="font-semibold">{formatDate(media.updatedAt)}</dd></div>}
            </dl>
            {!corbeille && <p className="mt-4"><CopierAdresse chemin={mediaUrl(media.keyLarge)} /></p>}
          </Card>

          <Card>
            <h2 className="text-lg font-extrabold text-marine">Utilisée sur le site</h2>
            {usages.length === 0 ? (
              <p className="mt-2 text-sm text-discret">Cette image n’est utilisée nulle part pour l’instant.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                {usages.map((u) => (
                  <li key={u.id}>{u.url ? <Link to={u.url} className="font-semibold text-bleu underline underline-offset-4">{u.label}</Link> : u.label}</li>
                ))}
              </ul>
            )}
          </Card>

          {peutModifier && !corbeille && (
            <Card>
              <h2 className="text-lg font-extrabold text-marine">Remplacer l’image</h2>
              <p className="mt-2 mb-4 text-sm text-discret">La nouvelle image prend sa place partout où elle est utilisée.</p>
              <MediaUploader replaceId={media.id} compact />
            </Card>
          )}

          {peutSupprimer && (
            <Card className={corbeille ? '' : 'border-danger/40'}>
              {corbeille ? (
                <div className="flex flex-col gap-4">
                  <Form method="post"><Button name="intent" value="restore" disabled={busy}>Restaurer l’image</Button></Form>
                  <Form method="post" onSubmit={(ev) => { if (!confirm('Supprimer définitivement cette image ? Ce n’est pas réversible.')) ev.preventDefault() }}>
                    <Button variant="danger" name="intent" value="delete" disabled={busy}>Supprimer définitivement</Button>
                  </Form>
                </div>
              ) : (
                <>
                  <h2 className="text-lg font-extrabold text-danger">Supprimer</h2>
                  {usages.length > 0 && (
                    <div className="mt-3"><Alert type="alerte">Attention : cette image est utilisée à {usages.length} endroit{usages.length > 1 ? 's' : ''} du site.</Alert></div>
                  )}
                  <p className="mt-2 mb-4 text-sm text-discret">L’image va dans la corbeille (30 jours) et peut être restaurée.</p>
                  <Form method="post"><Button variant="danger" name="intent" value="trash" disabled={busy}>Mettre à la corbeille</Button></Form>
                </>
              )}
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
