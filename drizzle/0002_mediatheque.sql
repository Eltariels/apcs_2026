CREATE TABLE `media` (
	`id` text PRIMARY KEY NOT NULL,
	`key_large` text NOT NULL,
	`key_thumb` text NOT NULL,
	`mime` text NOT NULL,
	`original_name` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`alt` text DEFAULT '' NOT NULL,
	`width` integer NOT NULL,
	`height` integer NOT NULL,
	`size` integer NOT NULL,
	`uploaded_by` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE INDEX `media_created_idx` ON `media` (`created_at`);--> statement-breakpoint
CREATE INDEX `media_deleted_idx` ON `media` (`deleted_at`);--> statement-breakpoint
CREATE TABLE `media_usage` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`media_id` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`label` text NOT NULL,
	`url` text,
	FOREIGN KEY (`media_id`) REFERENCES `media`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `media_usage_media_idx` ON `media_usage` (`media_id`);--> statement-breakpoint
CREATE INDEX `media_usage_entity_idx` ON `media_usage` (`entity_type`,`entity_id`);