// Page publique provisoire. Le vrai site sera construit une fois le CMS terminé
// et la maquette choisie par l'association.
export const meta = () => [
  { title: 'APCS – Association pour la Protection des Colleys et des Shetland' },
  { name: 'robots', content: 'noindex' },
]

export default function Accueil() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-16">
      <p className="text-sm font-bold tracking-widest text-bleu">BIENTÔT</p>
      <h1 className="mt-2 text-4xl font-extrabold text-marine">Le nouveau site de l’APCS arrive.</h1>
      <p className="mt-4 text-lg">En attendant, vous pouvez nous joindre au <a href="tel:+33680248654" className="font-bold text-bleu">06 80 24 86 54</a>.</p>
      <p className="mt-10"><a href="/admin" className="font-bold text-bleu underline underline-offset-4">Espace bénévoles</a></p>
    </main>
  )
}
