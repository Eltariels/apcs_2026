import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router'
import './app.css'

export const links = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap' },
]

export function Layout({ children }) {
  return (
    <html lang="fr">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return <Outlet />
}

export function ErrorBoundary({ error }) {
  let title = 'Une erreur est survenue'
  let details = 'Le problème a été enregistré. Réessayez dans un instant.'
  let stack

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      title = 'Page introuvable'
      details = 'Cette page n’existe pas ou a été déplacée.'
    } else if (error.status === 403) {
      title = 'Accès refusé'
      details = typeof error.data === 'string' ? error.data : 'Vous n’avez pas la permission d’accéder à cette page.'
    } else {
      details = typeof error.data === 'string' ? error.data : error.statusText || details
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message
    stack = error.stack
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-20">
      <h1 className="text-3xl font-extrabold text-marine">{title}</h1>
      <p className="mt-4 text-lg">{details}</p>
      <p className="mt-8"><a href="/admin" className="font-bold text-bleu underline underline-offset-4">Retour au tableau de bord</a></p>
      {stack && <pre className="mt-8 overflow-x-auto rounded-xl bg-white p-4 text-sm">{stack}</pre>}
    </main>
  )
}
