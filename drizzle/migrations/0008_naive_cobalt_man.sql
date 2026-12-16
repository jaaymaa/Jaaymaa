CREATE TABLE `shop_moderation_events` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`type` text NOT NULL,
	`level` integer DEFAULT 0 NOT NULL,
	`confirmed_report_count` integer DEFAULT 0 NOT NULL,
	`message` text NOT NULL,
	`created_at` integer NOT NULL,
	`created_by` text,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_shop_moderation_events_shop_created` ON `shop_moderation_events` (`shop_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `shop_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`shop_id` text NOT NULL,
	`reporter_hash` text NOT NULL,
	`reason` text NOT NULL,
	`details` text,
	`status` text DEFAULT 'PENDING' NOT NULL,
	`created_at` integer NOT NULL,
	`reviewed_at` integer,
	`reviewed_by` text,
	FOREIGN KEY (`shop_id`) REFERENCES `shops`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `shop_reports_shop_reporter_unique` ON `shop_reports` (`shop_id`,`reporter_hash`);--> statement-breakpoint
CREATE INDEX `idx_shop_reports_status_created` ON `shop_reports` (`status`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_shop_reports_shop_status` ON `shop_reports` (`shop_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_shop_reports_reporter_created` ON `shop_reports` (`reporter_hash`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_shop_reports_reviewed_at` ON `shop_reports` (`shop_id`,`reviewed_at`);--> statement-breakpoint
ALTER TABLE `shops` ADD `moderation_level` integer DEFAULT 0 NOT NULL;