CREATE TABLE `login_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`username_fingerprint` text NOT NULL,
	`source_fingerprint` text NOT NULL,
	`attempted_at` text NOT NULL,
	`succeeded` integer NOT NULL,
	CONSTRAINT "login_attempts_username_fingerprint_not_empty" CHECK(length(trim("login_attempts"."username_fingerprint")) > 0),
	CONSTRAINT "login_attempts_source_fingerprint_not_empty" CHECK(length(trim("login_attempts"."source_fingerprint")) > 0),
	CONSTRAINT "login_attempts_succeeded_is_boolean" CHECK("login_attempts"."succeeded" IN (0, 1))
);
--> statement-breakpoint
CREATE INDEX `login_attempts_username_fingerprint_idx` ON `login_attempts` (`username_fingerprint`);--> statement-breakpoint
CREATE INDEX `login_attempts_source_fingerprint_idx` ON `login_attempts` (`source_fingerprint`);--> statement-breakpoint
CREATE INDEX `login_attempts_attempted_at_idx` ON `login_attempts` (`attempted_at`);--> statement-breakpoint
CREATE INDEX `login_attempts_username_fingerprint_attempted_at_idx` ON `login_attempts` (`username_fingerprint`,`attempted_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`session_token_hash` text NOT NULL,
	`csrf_token_hash` text NOT NULL,
	`created_at` text NOT NULL,
	`last_seen_at` text NOT NULL,
	`idle_expires_at` text NOT NULL,
	`absolute_expires_at` text NOT NULL,
	`revoked_at` text,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "sessions_session_token_hash_not_empty" CHECK(length(trim("sessions"."session_token_hash")) > 0),
	CONSTRAINT "sessions_csrf_token_hash_not_empty" CHECK(length(trim("sessions"."csrf_token_hash")) > 0),
	CONSTRAINT "sessions_last_seen_after_created" CHECK("sessions"."last_seen_at" >= "sessions"."created_at"),
	CONSTRAINT "sessions_idle_expires_after_created" CHECK("sessions"."idle_expires_at" > "sessions"."created_at"),
	CONSTRAINT "sessions_absolute_expires_after_created" CHECK("sessions"."absolute_expires_at" > "sessions"."created_at"),
	CONSTRAINT "sessions_idle_not_after_absolute" CHECK("sessions"."idle_expires_at" <= "sessions"."absolute_expires_at"),
	CONSTRAINT "sessions_revoked_not_before_created" CHECK("sessions"."revoked_at" IS NULL OR "sessions"."revoked_at" >= "sessions"."created_at")
);
--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_idle_expires_at_idx` ON `sessions` (`idle_expires_at`);--> statement-breakpoint
CREATE INDEX `sessions_absolute_expires_at_idx` ON `sessions` (`absolute_expires_at`);--> statement-breakpoint
CREATE INDEX `sessions_revoked_at_idx` ON `sessions` (`revoked_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_session_token_hash_unique` ON `sessions` (`session_token_hash`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`username_normalized` text NOT NULL,
	`password_hash` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`password_changed_at` text NOT NULL,
	`last_login_at` text,
	`external_identity_id` text,
	CONSTRAINT "users_username_not_empty" CHECK(length(trim("users"."username")) > 0),
	CONSTRAINT "users_username_max_length" CHECK(length("users"."username") <= 255),
	CONSTRAINT "users_username_normalized_not_empty" CHECK(length(trim("users"."username_normalized")) > 0),
	CONSTRAINT "users_password_hash_not_empty" CHECK(length(trim("users"."password_hash")) > 0),
	CONSTRAINT "users_active_is_boolean" CHECK("users"."active" IN (0, 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_normalized_unique` ON `users` (`username_normalized`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_external_identity_id_unique` ON `users` (`external_identity_id`);