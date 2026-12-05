import { index, layout, prefix, route } from '@react-router/dev/routes'

export default [
  // Site public (provisoire : simple aperçu en attendant la maquette choisie).
  index('routes/accueil.jsx'),
  // Fichiers de la médiathèque (servis depuis R2).
  route('media/*', 'routes/media.js'),

  ...prefix('admin', [
    // Pages accessibles sans être connecté.
    route('connexion', 'routes/admin/connexion.jsx'),
    route('inscription', 'routes/admin/inscription.jsx'),
    route('reinitialiser/:token', 'routes/admin/reinitialiser.jsx'),
    route('deconnexion', 'routes/admin/deconnexion.jsx'),

    // Back-office (connexion obligatoire).
    layout('routes/admin/layout.jsx', [
      index('routes/admin/tableau-de-bord.jsx'),
      route('profil', 'routes/admin/profil.jsx'),
      route('medias', 'routes/admin/medias.jsx'),
      route('medias/envoyer', 'routes/admin/medias-envoyer.js'),
      route('medias/choisir', 'routes/admin/medias-choisir.js'),
      route('medias/:id', 'routes/admin/media.jsx'),
      route('comptes', 'routes/admin/comptes.jsx'),
      route('comptes/:id', 'routes/admin/compte.jsx'),
      route('roles', 'routes/admin/roles.jsx'),
      route('roles/:id', 'routes/admin/role.jsx'),
      route('journal', 'routes/admin/journal.jsx'),
      route('erreurs', 'routes/admin/erreurs.jsx'),
    ]),
  ]),
]
