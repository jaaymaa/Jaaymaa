ALTER TABLE `shops` ADD COLUMN `deleted_at` integer;
--> statement-breakpoint
CREATE INDEX `idx_shops_deleted_at` ON `shops` (`deleted_at`);
