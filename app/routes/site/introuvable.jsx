import { data } from 'react-router'

// Adresse inconnue : renvoie une vraie erreur 404 (affichée par la mise en page parente).
export async function loader() {
  throw data('Page introuvable.', { status: 404 })
}

export default function Introuvable() {
  return null
}
