# CMS APCS

Back-office et site de l'APCS, en JavaScript, hébergé sur Cloudflare (gratuit).

- **React Router 8** (site public + admin, rendu serveur) sur **Cloudflare Workers**
- **D1** (base SQLite) via **Drizzle ORM** · **R2** (photos, sauvegardes)
- **Tailwind CSS 4** · **TipTap** (éditeur de texte) · **Zod** (validation) · **Vitest** (tests)

## Démarrer en local

```bash
npm install
npm run db:migrate:local   # crée la base locale (tables + rôles par défaut)
npm run dev                # http://localhost:5173
```

Puis ouvrir `http://localhost:5173/admin/inscription` : **le premier compte créé devient administrateur**.
Les inscriptions suivantes sont « en attente » jusqu'à validation par un administrateur.

| Commande | Rôle |
|---|---|
| `npm test` | tests automatiques |
| `npm run check` | tests **puis** build : à lancer avant chaque commit |
| `npm run db:generate` | crée une migration après modification de `db/schema.js` |

### Tester sans toucher à ses données

La base locale de développement (`.wrangler/state`) contient tes propres comptes et contenus.
Pour des essais (ou des tests automatisés), lancer le site sur une **base séparée** :

```powershell
npx wrangler d1 migrations apply apcs-db --local --persist-to .wrangler/test-state
$env:APCS_STATE_DIR = '.wrangler/test-state'; npx react-router dev --port 5199
```

Supprimer le dossier `.wrangler/test-state` remet cette base de test à zéro.

## Organisation

```
app/
├─ routes.js                 ← toutes les adresses du site et de l'admin
├─ content/                  ← types de contenus, cycle de vie, texte riche (partagé)
│  ├─ types.js               ← déclarer un nouveau type de contenu ici
│  └─ workflow.js            ← brouillon → relecture → programmé → publié → archivé
├─ lib/
│  ├─ content.server.js      ← LE point d'entrée pour enregistrer un contenu
│  ├─ auth.server.js · session.server.js · password.server.js
│  ├─ activity.server.js     ← journal d'activité + journal d'erreurs
│  ├─ media.server.js · image.client.js
│  ├─ cache.server.js        ← cache des pages publiques
│  └─ maintenance.server.js  ← nettoyage + sauvegardes
├─ components/               ← interface (éditeur, sélecteur d'image, messages…)
└─ routes/
   ├─ site/                  ← pages publiques (mise en page provisoire)
   └─ admin/                 ← back-office
workers/app.js               ← entrée Cloudflare : cache + tâches automatiques
tests/                       ← tests automatiques
```

## Règles du projet

- **Enregistrer un contenu = `saveEntry()`** (`app/lib/content.server.js`). Elle gère d'office :
  permissions, champs obligatoires, modifications simultanées, historique des versions (30 max),
  journal d'activité, utilisations des images, cache du site.
- **Toute autre modification passe par `logActivity()`** ; chaque action a un libellé dans `app/lib/actions.js`.
- **Chaque page de l'admin vérifie sa permission** (`requirePermission`, `can`).
- Les fichiers `*.server.js` ne sont jamais envoyés au navigateur.

## Contenus (façon WordPress)

- `data` = version en ligne, `draft` = copie de travail. On modifie toujours le brouillon ;
  « Publier » / « Mettre à jour » le recopie en ligne.
- Statuts : brouillon, en relecture (contributeurs), programmé, publié, **archivé**
  (retiré des listes, page toujours accessible et listée dans `/actualites/archives`).
- Corbeille (30 jours), dupliquer, aperçu, sauvegarde automatique toutes les 30 s
  (ni dans l'historique ni dans le journal), référencement Google pré-rempli.
- **Ajouter un type** (pages…) : le déclarer dans `app/content/types.js`, puis ajouter
  ses routes dans `app/routes.js` en réutilisant `routes/admin/contenus.jsx` et `contenu.jsx`.
  Types de champs (`app/content/fields.js`) : `text`, `textarea`, `richtext`, `select`, `date`, `boolean`,
  `image`, `gallery`, `tel`, `email`, `url`, `link`, `blocks`. Options d'un type : `section` (regroupe les champs à l'écran), `listField`, `thumbField`,
  `quickFields` (modifiables en un clic depuis la liste), `summaryField`, `beforeSave` (règle automatique).

## Site public : maquette « Horizon bleu »

Le site reprend `maquette_proto/accueil-horizon-bleu.html` (et les PDF `maquette_final`).

- **Briques communes** : `app/components/site/ui.jsx` (icônes, boutons pilule, surtitres, titres,
  sections), `Page.jsx` (fil d'Ariane, en-tête de page, filtres, pagination), `SiteLayout.jsx`
  (en-tête, menu « Menu » ≤ 900 px, pied de page 4 colonnes, barre « Appeler » fixe ≤ 600 px).
- **Points de rupture de la maquette** (`app/app.css`) : `tab:` ≥ 601 px, `ordi:` ≥ 901 px,
  `ecran:` ≥ 1500 px. Couleurs `ciel`, `pale`, `voile`, `marine`, `bleu`, `nuit` ; polices Manrope
  et Playfair Display, **hébergées par le site** (`@fontsource`).
- **Page d'accueil** : tant qu'aucune n'est choisie, le site affiche celle du modèle
  (`app/content/modele.js`), remplie avec les vrais chiens, articles et coordonnées. Dans
  Admin › Pages, « Créer la page d'accueil à partir du modèle » en fait une page modifiable.
  Photos du modèle : `public/images/modele/` (remplacées dès qu'une photo est choisie dans le bloc).
- **Pages toutes prêtes**, remplies avec les Réglages : `/contact`, `/faire-un-don`,
  `/mentions-legales` (`PagesFixes.jsx`). Créer une page à la même adresse la remplace.
- Chiens : `/adopter` (filtres race/sexe), `/panier-retraite`, `/nos-adoptes`, `/ils-nous-ont-quittes`,
  fiche `/chiens/:adresse` (galerie, « Il vous intéresse ? », autres chiens).
  Journal : `/actualites` (catégories, dernier article en grand), `/actualites/archives`, article + « À lire aussi ».

## Pages, réglages, menus

- **Pages** (type `page`) : construites avec des **blocs** (`app/content/blocks.js`).
  *Grandes sections* (toute la largeur, couleur de fond au choix) : grande bannière, bandeau
  d'engagements, présentation avec photo, liste de chiens (un chien en grand + carte de conseil, ou
  grille), façons d'aider (3 cartes), dernières actualités (1 grande + 2 petites), appel à l'action,
  nous contacter. *Contenu* (colonne de lecture) : titre, texte, image, image + texte, bouton,
  encadré, question fréquente, galerie, vidéo YouTube, séparateur. Éditeur : `app/components/BlocksEditor.jsx` ; affichage : `app/components/site/Blocks.jsx`.
  Adresse publique `/:adresse` ; les adresses déjà utilisées par le site sont refusées (`RESERVED_SLUGS`).
  Une page peut devenir la **page d'accueil** (`/`).
- Les vidéos YouTube ne se chargent qu'au clic (youtube-nocookie) : rien n'est envoyé à Google avant.
- **Réglages** (`app/content/settings.js`) : nom, logo, téléphones, email, horaires, adresse, texte « don »,
  réseaux, référencement. Lus par la mise en page du site (`getSiteChrome`, `app/lib/chrome.server.js`).
- **Menus** (`app/content/menus.js`) : menu du haut (6 liens), colonnes « Rencontrer » et
  « S'engager » du bas de page, et petits liens tout en bas (l'ancien menu « pied » y est repris).

## Adresses (URL)

- **Redirections 301** (`app/lib/redirects.server.js`) : ajoutées à la main (y compris l'adresse complète
  d'une page de l'ancien blog, paramètres compris) ou **créées toutes seules** quand une page en ligne
  change d'adresse. Pas de boucle, pas de chaîne (A → B → C devient A → C).
- **Adresses introuvables** : chaque 404 publique est notée (visites, provenance) pour pouvoir la rediriger ;
  ménage automatique (90 jours, 1000 lignes au plus). Le tableau de bord signale les liens cassés fréquents.
- `/sitemap.xml` (toutes les pages en ligne) et `/robots.txt` sont générés automatiquement.
- Migration `drizzle/0004_redirections.sql` : `npm run db:migrate:local` sur une base existante.

## Chiens

- Type `chien` (`app/content/types.js`, logique propre dans `app/content/dogs.js`).
- **Situation** (à l'adoption, S.O.S, panier retraite, réservé, adopté, nous a quittés) distincte du
  statut de publication ; modifiable **en un clic** depuis la liste. Passer à « Adopté » remplit la
  date d'adoption (règle `dogBeforeSave`).
- **Âge calculé** à partir de la date de naissance, jamais à mettre à jour à la main.
- Pages publiques : `/adopter` (S.O.S en premier, filtres race et sexe), `/nos-adoptes`,
  `/ils-nous-ont-quittes`, et la fiche `/chiens/:adresse` (galerie, caractère, santé, bouton « Appeler »).

## Médiathèque

- Photos **redimensionnées dans le navigateur** en 3 tailles (2000 / 1000 / 480 px, WebP),
  Cloudflare gratuit ne pouvant pas traiter d'images. Sur téléphone : bouton « Prendre une photo ».
- **Point d'intérêt** : gardé visible quand l'image est recadrée (`object-position`).
- Images responsives : `imageProps(media, sizes)` dans `app/lib/format.js`.
- Le serveur vérifie le vrai format des fichiers ; servis par `/media/…` avec cache d'un an.

## Extensions et plugins

Écran **Extensions et plugins** (permission `plugins.manage`) : activer, désactiver et régler chaque extension.
L'état est enregistré dans le réglage `plugins` (`{ enabled: { id: true }, config: { id: {…} } }`).
Une extension désactivée garde ses réglages ; ses blocs restent dans les pages mais ne s'affichent plus
(l'écran indique les pages concernées avant de la désactiver).

Livrées avec le site :
- **Bandeau d'annonce** : un message en haut de toutes les pages, avec couleur, lien et date de fin ;
- **Nos chiffres** : bloc de page avec le nombre de chiens adoptés (compté tout seul), en attente, et les années d'existence.

### Créer une extension

1. Créer `app/plugins/mon-extension/index.jsx` (partie commune, envoyée au navigateur) :

```jsx
export default {
  id: 'mon-extension',            // minuscules, chiffres, tirets
  nom: 'Mon extension', description: 'Ce qu’elle fait, en une phrase.', version: '1.0.0',
  settings: [ /* champs, mêmes types que partout : text, textarea, select, date, link, image… */ ],
  blocks: [{                      // blocs de page (identifiant commençant par « mon-extension- »)
    id: 'mon-extension-bloc', label: 'Mon bloc', icone: '★', description: '…',
    fields: [ /* champs du bloc */ ],
    Render: ({ bloc, data, medias }) => <div>{bloc.title}</div>,
  }],
  site: { avantEntete: ({ config, data }) => null, piedDePage: ({ config, data }) => null },
}
```

2. Si elle a besoin de la base ou d'une tâche de nuit : `app/plugins/mon-extension/server.js`
   (jamais envoyé au navigateur) avec, au choix, `loadSite({ config })`, `loadBlock: { 'mon-extension-bloc': (bloc, { config }) => données }`
   et `daily({ config })` (lancé chaque nuit vers 2 h 30).
3. L'ajouter à `PLUGINS` dans `app/plugins/registry.js` (et à `PLUGINS_SERVER` dans `registry.server.js` s'il y a un `server.js`).
4. `npm run check` : les tests vérifient que l'extension est bien déclarée.

Une extension qui plante n'emporte pas le site : son affichage est simplement masqué et l'erreur
part dans le **Journal d'erreurs**. L'extension « Bandeau d'annonce » sert d'exemple complet.

## Performances

- Polices hébergées par le site (pas d'appel à Google Fonts : RGPD). Photos du modèle en WebP.
- Pages publiques **mises en cache** chez Cloudflare (`workers/app.js`) ; la clé contient un numéro
  de version incrémenté à chaque publication, et l'identifiant de la version du code
  (`__APCS_BUILD__`, `vite.config.js`) : une mise en ligne ne sert jamais d'anciennes pages.
  Pas de cache en développement. L'en-tête `X-Apcs-Cache-Status: HIT` signale une page
  servie par le cache. ⚠️ Le cache Cloudflare n'est actif que sur un **domaine personnalisé**
  (pas sur `*.workers.dev`).
- Requêtes D1 regroupées (`db.batch`).

## Tâches automatiques (Cron Triggers, gratuits)

Définies dans `wrangler.jsonc`, exécutées par `workers/app.js` → `scheduled()` :

| Quand (UTC) | Quoi |
|---|---|
| toutes les 5 min | publications programmées |
| chaque nuit 2 h 30 | sessions expirées, corbeilles > 30 j, journal > 24 mois, erreurs > 90 j |
| lundi 3 h | sauvegarde de la base dans R2 (`backups/`, 8 gardées) |

Tester en local (serveur lancé) : `curl "http://localhost:5173/cdn-cgi/handler/scheduled?cron=*/5+*+*+*+*"`.
Les sauvegardes se téléchargent depuis l'admin (**Sauvegardes**). Les photos (R2) n'y sont pas incluses.

En plus, D1 garde un historique « Time Travel » : **7 jours sur le plan gratuit**, pour revenir
à n'importe quelle minute (`npx wrangler d1 time-travel restore apcs-db --timestamp=…`).
Au-delà, ce sont nos sauvegardes hebdomadaires qui prennent le relais.

## Mise en ligne (plus tard)

```bash
npx wrangler d1 create apcs-db           # puis copier l'id dans wrangler.jsonc
npx wrangler r2 bucket create apcs-media
npm run db:migrate:remote
npm run deploy
```

## Point de vigilance : mots de passe et plan gratuit

Le plan gratuit Workers limite chaque requête à environ **10 ms de calcul**.
Le hachage des mots de passe (PBKDF2) est réglé à **25 000 itérations** (`PASSWORD_ITERATIONS`).
À mesurer après la mise en ligne : si la connexion échoue (erreur 1102), baisser la valeur ;
si elle passe largement, l'augmenter. Les mots de passe sont re-hachés à la connexion suivante.
