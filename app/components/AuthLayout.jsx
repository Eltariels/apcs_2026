// Mise en page des écrans de connexion / inscription.
export function AuthLayout({ title, children, footer }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-4xl font-extrabold tracking-tight text-marine">APCS</p>
          <p className="mt-1 text-sm font-bold tracking-widest text-bleu">ESPACE BÉNÉVOLES</p>
        </div>
        <div className="rounded-2xl border border-bordure bg-white p-8 shadow-sm">
          <h1 className="mb-6 text-2xl font-extrabold text-marine">{title}</h1>
          {children}
        </div>
        {footer && <div className="mt-6 text-center">{footer}</div>}
      </div>
    </main>
  )
}
