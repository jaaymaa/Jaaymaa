ALTER TABLE `products` ADD `moderation_status` text DEFAULT 'NONE' NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD `moderation_reason` text;--> statement-breakpoint
ALTER TABLE `products` ADD `moderated_at` integer;--> statement-breakpoint
CREATE INDEX `idx_products_moderation_status` ON `products` (`moderation_status`,`created_at`);