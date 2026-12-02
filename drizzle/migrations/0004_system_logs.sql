CREATE TABLE IF NOT EXISTS `system_logs` (
  `id` text PRIMARY KEY NOT NULL,
  `level` text DEFAULT 'error' NOT NULL,
  `category` text DEFAULT 'system' NOT NULL,
  `message` text NOT NULL,
  `user_id` text,
  `phone` text,
  `details_json` text,
  `created_at` integer NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_system_logs_created_at` ON `system_logs` (`created_at`);
CREATE INDEX IF NOT EXISTS `idx_system_logs_level_created` ON `system_logs` (`level`, `created_at`);
CREATE INDEX IF NOT EXISTS `idx_system_logs_category_created` ON `system_logs` (`category`, `created_at`);
