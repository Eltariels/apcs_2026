CREATE TABLE `entries` (
	`id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`slug` text,
	`data` text,
	`draft` text,
	`author_id` text,
	`last_editor_id` text,
	`publish_at` integer,
	`published_at` integer,
	`archived_at` integer,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `entries_type_status_idx` ON `entries` (`type`,`status`);--> statement-breakpoint
CREATE UNIQUE INDEX `entries_type_slug_idx` ON `entries` (`type`,`slug`);--> statement-breakpoint
CREATE INDEX `entries_updated_idx` ON `entries` (`updated_at`);--> statement-breakpoint
CREATE TABLE `revisions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_id` text NOT NULL,
	`version` integer NOT NULL,
	`kind` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`data` text NOT NULL,
	`author_id` text,
	`author_label` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`entry_id`) REFERENCES `entries`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `revisions_entry_idx` ON `revisions` (`entry_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `media` ADD `key_medium` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `media` ADD `focal_x` real DEFAULT 50 NOT NULL;--> statement-breakpoint
ALTER TABLE `media` ADD `focal_y` real DEFAULT 50 NOT NULL;