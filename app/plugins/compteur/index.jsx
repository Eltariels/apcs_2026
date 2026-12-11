// Extension « Nos chiffres » : un bloc de page qui affiche les chiffres clés de l'association,
// dont le nombre de chiens adoptés, calculé tout seul à partir des fiches.
// Exemple d'extension qui ajoute un bloc, avec des données chargées côté serveur (server.js).

/** Bloc affiché sur le site. `data` vient de server.js (loadBlock). */
function Chiffres({ bloc, data }) {
  const chiffres = data?.chiffres ?? []
  if (!chiffres.length) return null
  return (
    <section className="rounded-2xl bg-marine px-6 py-8 text-white md:px-10">
      {bloc.title && <h2 className="mb-6 text-3xl font-extrabold">{bloc.title}</h2>}
      <dl className="grid gap-6 sm:grid-cols-3">
        {chiffres.map((c) => (
          <div key={c.label} className="flex flex-col-reverse gap-1">
            <dt className="text-lg text-white/85">{c.label}</dt>
            <dd className="text-5xl font-extrabold">{c.valeur.toLocaleString('fr-FR')}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** @type {import('../registry.js').Plugin} */
export default {
  id: 'compteur',
  nom: 'Nos chiffres',
  description: 'Ajoute le bloc de page « Nos chiffres » : chiens adoptés (compté automatiquement), années d’existence, chiens qui attendent une famille.',
  version: '1.0.0',
  auteur: 'APCS',
  settings: [
    { name: 'foundedYear', type: 'text', label: 'Année de création de l’association', max: 4, placeholder: 'Ex. : 1995' },
    { name: 'adoptionsAvant', type: 'text', label: 'Adoptions avant le nouveau site', max: 6, placeholder: 'Ex. : 850',
      hint: 'Ajouté au nombre de chiens « Adopté » du site, pour compter aussi les adoptions plus anciennes.' },
  ],
  blocks: [
    { id: 'compteur-chiffres', label: 'Nos chiffres', icone: '#', description: 'Les chiffres clés de l’association, mis à jour tout seuls.',
      fields: [
        { name: 'title', type: 'text', label: 'Titre', max: 120, default: 'L’APCS en chiffres' },
        { name: 'adoptes', type: 'boolean', label: 'Afficher le nombre de chiens adoptés', default: true },
        { name: 'attente', type: 'boolean', label: 'Afficher le nombre de chiens qui attendent une famille', default: true },
        { name: 'annees', type: 'boolean', label: 'Afficher les années d’existence', default: true },
      ],
      Render: Chiffres },
  ],
}
