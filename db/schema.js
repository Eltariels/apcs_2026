import { sqliteTable, text, integer, real, index, uniqueIndex } from 'drizzle-orm/sqlite-core'

// Toutes les dates sont stockées en millisecondes (Date.now()).

/** Rôles (Administrateur, Éditeur…) et leurs permissions. */
export const roles = sqliteTable('roles', {
  id: text('id').primaryKey(), // identifiant lisible : "administrateur", "editeur"…
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  /** Liste JSON des permissions, ex. ["content.create","media.upload"]. */
  permissions: text('permissions', { mode: 'json' }).notNull().$type().default([]),
  /** Rôle livré avec le CMS : non supprimable. */
  isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
})

/** Comptes du back-office. */
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  roleId: text('role_id').notNull().references(() => roles.id),
  /** "pending" (inscription à valider), "active", "disabled". */
  status: text('status').notNull().default('pending'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  lastLoginAt: integer('last_login_at'),
})

/** Sessions de connexion. L'id est l'empreinte SHA-256 du jeton du cookie. */
export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull(),
  ip: text('ip'),
  userAgent: text('user_agent'),
}, (t) => [index('sessions_user_idx').on(t.userId)])

/** Liens de réinitialisation de mot de passe, générés par un admin. */
export const passwordResets = sqliteTable('password_resets', {
  id: text('id').primaryKey(), // empreinte SHA-256 du jeton
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdBy: text('created_by'),
  expiresAt: integer('expires_at').notNull(),
  usedAt: integer('used_at'),
  createdAt: integer('created_at').notNull(),
})

/** Journal d'activité : qui a fait quoi, et quand. */
export const activityLog = sqliteTable('activity_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: text('user_id'),
  /** Copie du nom/email au moment de l'action (reste lisible si le compte est supprimé). */
  userLabel: text('user_label'),
  action: text('action').notNull(), // ex. "auth.login", "user.update"
  entityType: text('entity_type'),
  entityId: text('entity_id'),
  summary: text('summary').notNull(),
  /** Détails JSON (avant / après…). */
  details: text('details', { mode: 'json' }),
  ip: text('ip'),
  userAgent: text('user_agent'),
  createdAt: integer('created_at').notNull(),
}, (t) => [
  index('activity_created_idx').on(t.createdAt),
  index('activity_user_idx').on(t.userId),
  index('activity_action_idx').on(t.action),
])

/**
 * Médiathèque. Les fichiers sont dans R2 ; on stocke ici leurs clés et infos.
 * Chaque image existe en trois tailles, générées dans le navigateur à l'envoi :
 * "large" (2000 px max), "medium" (1000 px max) et "thumb" (480 px max).
 */
export const media = sqliteTable('media', {
  id: text('id').primaryKey(),
  keyLarge: text('key_large').notNull(),
  keyMedium: text('key_medium').notNull().default(''),
  keyThumb: text('key_thumb').notNull(),
  /** Point d'intérêt (en %), gardé visible quand l'image est recadrée. */
  focalX: real('focal_x').notNull().default(50),
  focalY: real('focal_y').notNull().default(50),
  mime: text('mime').notNull(), // image/webp ou image/jpeg
  originalName: text('original_name').notNull(),
  title: text('title').notNull().default(''),
  /** Texte alternatif (lu par les lecteurs d'écran et Google). */
  alt: text('alt').notNull().default(''),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  /** Poids en octets de la grande version. */
  size: integer('size').notNull(),
  uploadedBy: text('uploaded_by'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  /** Mise à la corbeille (null = visible). */
  deletedAt: integer('deleted_at'),
}, (t) => [index('media_created_idx').on(t.createdAt), index('media_deleted_idx').on(t.deletedAt)])

/**
 * Où chaque image est utilisée (page, fiche chien, réglage…).
 * Rempli par les contenus quand ils sont enregistrés ; sert à prévenir
 * avant de supprimer une image encore affichée sur le site.
 */
export const mediaUsage = sqliteTable('media_usage', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  mediaId: text('media_id').notNull().references(() => media.id, { onDelete: 'cascade' }),
  entityType: text('entity_type').notNull(), // ex. "page", "dog", "setting"
  entityId: text('entity_id').notNull(),
  label: text('label').notNull(), // ex. "Page Accueil – bloc Hero"
  url: text('url'), // lien vers l'écran d'édition
}, (t) => [index('media_usage_media_idx').on(t.mediaId), index('media_usage_entity_idx').on(t.entityType, t.entityId)])

/**
 * Contenus éditoriaux (actualités, et plus tard chiens, pages…), façon WordPress.
 *
 * - `data`  : la version EN LIGNE (null tant que jamais publiée)
 * - `draft` : la copie de travail (null s'il n'y a pas de modification en cours)
 * On modifie toujours `draft` ; « Publier » la recopie dans `data`.
 *
 * Statuts : draft (brouillon), pending (en relecture), scheduled (programmé),
 * published (publié), archived (archivé : retiré des listes, page toujours accessible).
 */
export const entries = sqliteTable('entries', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // ex. "article"
  status: text('status').notNull().default('draft'),
  /** Titre de travail (liste et recherche dans l'admin). */
  title: text('title').notNull().default(''),
  /** Adresse en ligne (fixée à la publication). */
  slug: text('slug'),
  data: text('data', { mode: 'json' }),
  draft: text('draft', { mode: 'json' }),
  authorId: text('author_id'),
  lastEditorId: text('last_editor_id'),
  publishAt: integer('publish_at'),
  publishedAt: integer('published_at'),
  archivedAt: integer('archived_at'),
  /** Augmente à chaque enregistrement : détecte les modifications simultanées. */
  version: integer('version').notNull().default(1),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
  deletedAt: integer('deleted_at'),
}, (t) => [
  index('entries_type_status_idx').on(t.type, t.status),
  uniqueIndex('entries_type_slug_idx').on(t.type, t.slug),
  index('entries_updated_idx').on(t.updatedAt),
])

/** Historique des versions d'un contenu (« revenir à cette version »). */
export const revisions = sqliteTable('revisions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  entryId: text('entry_id').notNull().references(() => entries.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  kind: text('kind').notNull(), // "save", "publish", "restore"
  title: text('title').notNull().default(''),
  data: text('data', { mode: 'json' }).notNull(),
  authorId: text('author_id'),
  authorLabel: text('author_label'),
  createdAt: integer('created_at').notNull(),
}, (t) => [index('revisions_entry_idx').on(t.entryId, t.createdAt)])

/** Réglages clé / valeur (coordonnées, version du cache…). */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }),
  updatedAt: integer('updated_at').notNull(),
})

/** Journal d'erreurs techniques. */
export const errorLog = sqliteTable('error_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userId: text('user_id'),
  message: text('message').notNull(),
  stack: text('stack'),
  method: text('method'),
  path: text('path'),
  createdAt: integer('created_at').notNull(),
}, (t) => [index('error_created_idx').on(t.createdAt)])

/** Redirections : une ancienne adresse renvoie vers la nouvelle (code 301, retenu par Google). */
export const redirects = sqliteTable('redirects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  fromPath: text('from_path').notNull().unique(),
  toPath: text('to_path').notNull(),
  auto: integer('auto', { mode: 'boolean' }).notNull().default(false), // créée toute seule (changement d'adresse)
  note: text('note'),
  hits: integer('hits').notNull().default(0),
  lastHitAt: integer('last_hit_at'),
  createdBy: text('created_by'),
  createdAt: integer('created_at').notNull(),
})

/** Adresses demandées mais introuvables (liens cassés, anciens liens…), pour les rediriger. */
export const notFound = sqliteTable('not_found', {
  path: text('path').primaryKey(),
  hits: integer('hits').notNull().default(1),
  referrer: text('referrer'),
  firstAt: integer('first_at').notNull(),
  lastAt: integer('last_at').notNull(),
}, (t) => [index('not_found_last_idx').on(t.lastAt)])
