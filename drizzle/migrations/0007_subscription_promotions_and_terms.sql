ALTER TABLE `platform_settings` ADD `pro_6_month_discount_percent` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `platform_settings` ADD `pro_12_month_discount_percent` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `platform_settings` ADD `pro_plus_6_month_discount_percent` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `platform_settings` ADD `pro_plus_12_month_discount_percent` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `subscription_payments` ADD `duration_months` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `subscription_payments` ADD `discount_percent` integer DEFAULT 0 NOT NULL;