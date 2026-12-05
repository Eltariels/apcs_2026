# CMS APCS

Back-office et site de l'APCS, en JavaScript, hébergé sur Cloudflare (gratuit).

- **React Router 8** (site public + admin, rendu serveur) sur **Cloudflare Workers**
- **D1** (base SQLite) via **Drizzle ORM** · **R2** (photos)
- **Tailwind CSS 4** · **Zod** (validation)

## Démarrer en local

```bash
npm install
npm run db:migrate:local   # crée la base locale (tables + rôles par défaut)
npm run dev                # http://localhost:5173
```

Puis ouvrir `http://localhost:5173/admin/inscription` : **le premier compte créé devient administrateur**.
Les inscriptions suivantes sont « en attente » jusqu'à validation par un administrateur.

## Organisation

```
app/
├─ routes.js                 ← toutes les adresses du site et de l'admin
├─ root.jsx                  ← squelette HTML + page d'erreur
├─ entry.server.jsx          ← rendu serveur + enregistrement des erreurs
├─ components/               ← composants d'interface (ui.jsx…)
├─ lib/
│  ├─ db.server.js           ← accès à D1
│  ├─ session.server.js      ← sessions (cookie + table sessions)
│  ├─ password.server.js     ← hachage PBKDF2 des mots de passe
│  ├─ auth.server.js         ← middleware de l'admin, permissions, anti-brute-force
│  ├─ activity.server.js     ← journal d'activité + journal d'erreurs
│  ├─ media.server.js        ← stockage R2 des images
│  ├─ image.client.js        ← redimensionnement des photos dans le navigateur
│  ├─ permissions.js         ← liste des permissions et des statuts
│  └─ actions.js             ← libellés des actions du journal
└─ routes/
   ├─ accueil.jsx            ← page publique provisoire
   └─ admin/                 ← connexion, inscription, comptes, rôles, journaux…
db/schema.js                 ← schéma de la base
drizzle/                     ← migrations SQL
workers/app.js               ← point d'entrée Cloudflare
```

## Règles du projet

- **Toute modification passe par `logActivity()`** (`app/lib/activity.server.js`) : compte, date, action, détail avant/après.
  Chaque nouvelle action reçoit un libellé dans `app/lib/actions.js`.
- **Chaque page de l'admin vérifie sa permission** avec `requirePermission(context, '…')`.
  Les permissions sont listées dans `app/lib/permissions.js`.
- Les fichiers `*.server.js` ne sont jamais envoyés au navigateur.

## Médiathèque

- Les photos sont **redimensionnées dans le navigateur** avant l'envoi (`app/lib/image.client.js`) :
  une grande version (2000 px max) et une vignette (480 px max), en WebP (JPEG si le navigateur ne sait pas faire de WebP).
  Cloudflare gratuit ne peut pas traiter d'images côté serveur.
- Le serveur vérifie le vrai format des fichiers (`sniffImage`) et les range dans **R2** (`app/lib/media.server.js`).
- Les fichiers sont servis par `/media/<id>/<version>-large.webp` (`app/routes/media.js`), mis en cache un an :
  chaque remplacement crée une nouvelle adresse.
- Suppression en deux temps : **corbeille** (restaurable), puis suppression définitive.
- La table `media_usage` indique où une image est utilisée. Les futurs contenus (pages, chiens…)
  devront la remplir à l'enregistrement.

## Modifier la base

1. Modifier `db/schema.js`
2. `npm run db:generate` (crée une migration SQL dans `drizzle/`)
3. `npm run db:migrate:local`

## Mise en ligne (plus tard)

```bash
npx wrangler d1 create apcs-db           # puis copier l'id dans wrangler.jsonc
npx wrangler r2 bucket create apcs-media
npm run db:migrate:remote
npm run deploy
```

## Point de vigilance : mots de passe et plan gratuit

Le plan gratuit Workers limite chaque requête à environ **10 ms de calcul**.
Le hachage des mots de passe (PBKDF2) est volontairement coûteux : il est réglé à
**25 000 itérations** (`PASSWORD_ITERATIONS` dans `wrangler.jsonc`).
À mesurer après la mise en ligne : si la connexion échoue (erreur 1102), baisser la valeur ;
si elle passe largement, l'augmenter. Les mots de passe existants sont re-hachés
automatiquement à la connexion suivante.
