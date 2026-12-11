// Mise en page PROVISOIRE du site public.
// Elle sera remplacée par la maquette choisie par l'association ;
// les contenus, eux, viennent déjà du CMS.

export function SiteLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="border-b border-bordure">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <a href="/" className="text-2xl font-extrabold text-marine no-underline">APCS</a>
          <nav aria-label="Navigation principale" className="flex flex-wrap gap-5 text-lg font-semibold">
            <a href="/adopter" className="text-encre no-underline hover:text-bleu">Adopter</a>
            <a href="/nos-adoptes" className="text-encre no-underline hover:text-bleu">Nos adoptés</a>
            <a href="/actualites" className="text-encre no-underline hover:text-bleu">Actualités</a>
            <a href="tel:+33680248654" className="text-bleu no-underline">06 80 24 86 54</a>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-bordure bg-fond">
        <div className="mx-auto max-w-5xl px-5 py-8 text-sm text-discret">
          © APCS · Association pour la Protection des Colleys et des Shetland
        </div>
      </footer>
    </div>
  )
}
