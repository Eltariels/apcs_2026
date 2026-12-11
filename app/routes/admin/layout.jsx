import { Form, isRouteErrorResponse, NavLink, Outlet, useRouteError, useRouteLoaderData } from 'react-router'
import { and, count, eq, isNull } from 'drizzle-orm'
import { currentUser, requireUserMiddleware } from '~/lib/auth.server.js'
import { getDb, schema } from '~/lib/db.server.js'
import { can } from '~/lib/permissions.js'
import { ToastProvider } from '~/components/Toast.jsx'

export const middleware = [requireUserMiddleware]

export async function loader({ context }) {
  const user = currentUser(context)
  const db = getDb()
  const [comptes, relecture] = await db.batch([
    db.select({ n: count() }).from(schema.users).where(eq(schema.users.status, 'pending')),
    db.select({ n: count() }).from(schema.entries).where(and(eq(schema.entries.status, 'pending'), isNull(schema.entries.deletedAt))),
  ])
  return {
    user,
    enAttente: can(user, 'users.manage') ? comptes[0]?.n ?? 0 : 0,
    aRelire: can(user, 'content.publish') ? relecture[0]?.n ?? 0 : 0,
  }
}

/** Menu du back-office. `permission` : rubrique visible seulement si autorisée. `bientot` : pas encore développée. */
const MENU = [
  { titre: 'Général', items: [
    { to: '/admin', label: 'Tableau de bord', end: true, badge: 'aRelire' },
    { to: '/admin/aide', label: 'Comment faire ?' },
  ] },
  { titre: 'Contenus', items: [
    { to: '/admin/chiens', label: 'Chiens' },
    { to: '/admin/actualites', label: 'Actualités' },
    { to: '/admin/pages', label: 'Pages' },
    { to: '/admin/medias', label: 'Médiathèque' },
  ] },
  { titre: 'Site', items: [
    { to: '/admin/menus', label: 'Menus', permission: 'settings.manage' },
    { to: '/admin/reglages', label: 'Réglages', permission: 'settings.manage' },
    { to: '/admin/adresses', label: 'Adresses (URL)', permission: 'settings.manage' },
    { to: '/admin/extensions', label: 'Extensions et plugins', permission: 'plugins.manage' },
  ] },
  { titre: 'Administration', items: [
    { to: '/admin/comptes', label: 'Comptes', permission: 'users.manage', badge: 'enAttente' },
    { to: '/admin/roles', label: 'Rôles', permission: 'roles.manage' },
    { to: '/admin/journal', label: 'Journal d’activité', permission: 'logs.view' },
    { to: '/admin/erreurs', label: 'Journal d’erreurs', permission: 'logs.view' },
    { to: '/admin/sauvegardes', label: 'Sauvegardes', permission: 'settings.manage' },
  ] },
]

export default function AdminLayout({ loaderData }) {
  return <Shell {...loaderData}><Outlet /></Shell>
}

/** Erreur dans une page du back-office (introuvable, accès refusé…) : affichée avec le menu. */
export function ErrorBoundary() {
  const error = useRouteError()
  const d = useRouteLoaderData('routes/admin/layout')
  let titre = 'Une erreur est survenue'
  let texte = 'Le problème a été enregistré dans le journal d’erreurs. Réessayez dans un instant.'
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) { titre = 'Page introuvable'; texte = typeof error.data === 'string' && error.data !== 'Page introuvable.' ? error.data : 'Cette page n’existe pas (ou plus).' }
    else if (error.status === 403) { titre = 'Accès refusé'; texte = typeof error.data === 'string' ? error.data : 'Vous n’avez pas la permission d’ouvrir cette page.' }
    else if (typeof error.data === 'string') texte = error.data
  }
  const contenu = (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-extrabold text-marine">{titre}</h1>
      <p className="mt-4 text-lg">{texte}</p>
      <p className="mt-8"><a href="/admin" className="font-bold text-bleu underline underline-offset-4">Retour au tableau de bord</a></p>
    </div>
  )
  return d ? <Shell {...d}>{contenu}</Shell> : <main className="mx-auto max-w-2xl px-6 py-20">{contenu}</main>
}

function Shell({ user, enAttente, aRelire, children }) {
  const badges = { enAttente, aRelire }

  return (
    <ToastProvider>
    <div className="min-h-screen lg:flex">
      <aside className="bg-marine text-white lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:flex-none lg:overflow-y-auto">
        <div className="flex items-center justify-between gap-4 px-6 py-5 lg:block">
          <a href="/admin" className="block text-white no-underline">
            <span className="block text-2xl font-extrabold">APCS</span>
            <span className="block text-xs font-bold tracking-widest text-white/70">BACK-OFFICE</span>
          </a>
          <a href="/" className="text-sm font-semibold text-white/80 underline underline-offset-4 lg:mt-2 lg:inline-block">Voir le site</a>
        </div>
        <nav aria-label="Menu du back-office" className="flex gap-6 overflow-x-auto px-4 pb-4 lg:block lg:overflow-visible lg:pb-8">
          {MENU.map((groupe) => {
            const items = groupe.items.filter((i) => !i.permission || can(user, i.permission))
            if (!items.length) return null
            return (
              <div key={groupe.titre} className="flex-none lg:mb-6">
                <p className="px-3 pb-2 text-xs font-bold tracking-widest text-white/60 uppercase">{groupe.titre}</p>
                <ul className="flex gap-1 lg:flex-col">
                  {items.map((item) => (
                    <li key={item.label}>
                      {item.bientot ? (
                        <span className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 whitespace-nowrap text-white/45">
                          {item.label}<span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold">bientôt</span>
                        </span>
                      ) : (
                        <NavLink
                          to={item.to}
                          end={item.end}
                          className={({ isActive }) =>
                            `flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 whitespace-nowrap font-semibold no-underline ${isActive ? 'bg-white text-marine' : 'text-white hover:bg-white/10'}`}
                        >
                          {item.label}
                          {item.badge && badges[item.badge] > 0 && (
                            <span className="rounded-full bg-[#F5B83D] px-2 py-0.5 text-xs font-extrabold text-marine">{badges[item.badge]}</span>
                          )}
                        </NavLink>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-end gap-4 border-b border-bordure bg-white px-6 py-3">
          <form method="get" action="/admin/recherche" role="search" className="mr-auto flex min-w-0 flex-1 basis-64">
            <label htmlFor="recherche-globale" className="sr-only">Rechercher dans le back-office</label>
            <input id="recherche-globale" type="search" name="q" placeholder="Rechercher (actualités, photos, comptes…)"
              className="min-h-11 w-full max-w-md rounded-full border-2 border-bordure bg-fond px-5" />
          </form>
          <NavLink to="/admin/profil" className="text-right no-underline">
            <span className="block font-bold text-marine">{user.name}</span>
            <span className="block text-sm text-discret">{user.roleName}</span>
          </NavLink>
          <Form method="post" action="/admin/deconnexion">
            <button type="submit" className="min-h-11 rounded-full border-2 border-marine px-5 font-bold text-marine hover:bg-ciel">Se déconnecter</button>
          </Form>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-10">
          {children}
        </main>
      </div>
    </div>
    </ToastProvider>
  )
}
