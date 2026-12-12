import { index, layout, prefix, route } from '@react-router/dev/routes'

export default [
  // --- Site public (maquette « Horizon bleu ») ---
  layout('routes/site/layout.jsx', { id: 'site' }, [
    index('routes/accueil.jsx'),
    route('actualites', 'routes/site/actualites.jsx', { id: 'actualites' }),
    route('actualites/archives', 'routes/site/actualites.jsx', { id: 'actualites-archives' }),
    route('actualites/:slug', 'routes/site/actualite.jsx'),
    // Chiens : une même liste pour trois pages, selon leur situation.
    route('adopter', 'routes/site/chiens.jsx', { id: 'chiens-adopter' }),
    route('nos-adoptes', 'routes/site/chiens.jsx', { id: 'chiens-adoptes' }),
    route('panier-retraite', 'routes/site/chiens.jsx', { id: 'chiens-retraite' }),
    route('ils-nous-ont-quittes', 'routes/site/chiens.jsx', { id: 'chiens-disparus' }),
    route('chiens/:slug', 'routes/site/chien.jsx'),
    // Pages créées dans l'admin (/qui-sommes-nous…). /contact et /faire-un-don ont une page
    // toute prête (remplie avec les Réglages) tant qu'aucune page n'a été créée à cette adresse.
    route(':slug', 'routes/site/page.jsx'),
    // Toute autre adresse : « page introuvable », dans la mise en page du site.
    route('*', 'routes/site/introuvable.jsx', { id: 'site-introuvable' }),
  ]),
  // Pour Google.
  route('sitemap.xml', 'routes/sitemap.js'),
  route('robots.txt', 'routes/robots.js'),
  // Fichiers de la médiathèque (servis depuis R2).
  route('media/*', 'routes/media.js'),

  ...prefix('admin', [
    // Pages accessibles sans être connecté.
    route('connexion', 'routes/admin/connexion.jsx'),
    route('inscription', 'routes/admin/inscription.jsx'),
    route('reinitialiser/:token', 'routes/admin/reinitialiser.jsx'),
    route('deconnexion', 'routes/admin/deconnexion.jsx'),
    // Aperçu d'un contenu, avec la mise en page du site (connexion obligatoire).
    route('apercu/:id', 'routes/admin/apercu.jsx'),

    // Back-office (connexion obligatoire).
    layout('routes/admin/layout.jsx', [
      index('routes/admin/tableau-de-bord.jsx'),
      route('profil', 'routes/admin/profil.jsx'),
      route('recherche', 'routes/admin/recherche.jsx'),
      route('aide', 'routes/admin/aide.jsx'),

      // Contenus (un même écran générique par type de contenu).
      route('actualites', 'routes/admin/contenus.jsx', { id: 'admin-actualites' }),
      route('actualites/:id', 'routes/admin/contenu.jsx', { id: 'admin-actualite' }),
      route('chiens', 'routes/admin/contenus.jsx', { id: 'admin-chiens' }),
      route('chiens/:id', 'routes/admin/contenu.jsx', { id: 'admin-chien' }),
      route('pages', 'routes/admin/contenus.jsx', { id: 'admin-pages' }),
      route('pages/:id', 'routes/admin/contenu.jsx', { id: 'admin-page' }),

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
      route('sauvegardes', 'routes/admin/sauvegardes.jsx'),
      route('sauvegardes/:nom', 'routes/admin/sauvegarde-telecharger.js'),
      route('reglages', 'routes/admin/reglages.jsx'),
      route('menus', 'routes/admin/menus.jsx'),
      route('adresses', 'routes/admin/adresses.jsx'),
      route('extensions', 'routes/admin/extensions.jsx'),
      route('*', 'routes/site/introuvable.jsx', { id: 'admin-introuvable' }),
    ]),
  ]),
]
