import { notFoundOrRedirect } from '~/lib/redirects.server.js'

// Adresse inconnue : redirection si elle a été prévue, sinon vraie erreur 404
// (affichée par la mise en page parente) et adresse notée dans « Adresses introuvables ».
export async function loader({ request }) {
  return notFoundOrRedirect(request)
}

export default function Introuvable() {
  return null
}
