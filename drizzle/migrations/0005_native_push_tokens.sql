CREATE TABLE IF NOT EXISTS `native_push_tokens` (
  `id` text PRIMARY KEY NOT NULL,
  `user_id` text NOT NULL REFERENCES `users`(`id`) ON DELETE CASCADE,
  `token` text NOT NULL UNIQUE,
  `environment` text DEFAULT 'production' NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_native_push_tokens_user_id`
  ON `native_push_tokens` (`user_id`);
