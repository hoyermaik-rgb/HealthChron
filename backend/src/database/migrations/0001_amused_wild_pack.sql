CREATE TABLE `addresses` (
	`id` text PRIMARY KEY NOT NULL,
	`street` text NOT NULL,
	`house_number` text NOT NULL,
	`postal_code` text NOT NULL,
	`city` text NOT NULL,
	`country_code` text NOT NULL,
	`additional_information` text,
	`latitude` real,
	`longitude` real,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "addresses_country_code_iso3166_alpha2" CHECK(length("addresses"."country_code") = 2),
	CONSTRAINT "addresses_latitude_range" CHECK("addresses"."latitude" IS NULL OR ("addresses"."latitude" BETWEEN -90 AND 90)),
	CONSTRAINT "addresses_longitude_range" CHECK("addresses"."longitude" IS NULL OR ("addresses"."longitude" BETWEEN -180 AND 180))
);
--> statement-breakpoint
CREATE TABLE `doctor_facility_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`doctor_id` text NOT NULL,
	`facility_id` text NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`valid_from` text NOT NULL,
	`valid_until` text,
	`phone` text,
	`email` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`facility_id`) REFERENCES `medical_facilities`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "doctor_facility_assignments_valid_until_after_from" CHECK("doctor_facility_assignments"."valid_until" IS NULL OR "doctor_facility_assignments"."valid_until" >= "doctor_facility_assignments"."valid_from"),
	CONSTRAINT "doctor_facility_assignments_email_basic_shape" CHECK("doctor_facility_assignments"."email" IS NULL OR "doctor_facility_assignments"."email" LIKE '%_@_%.%')
);
--> statement-breakpoint
CREATE INDEX `doctor_facility_assignments_doctor_id_idx` ON `doctor_facility_assignments` (`doctor_id`);--> statement-breakpoint
CREATE INDEX `doctor_facility_assignments_facility_id_idx` ON `doctor_facility_assignments` (`facility_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `doctor_facility_assignments_one_active_primary_idx` ON `doctor_facility_assignments` (`doctor_id`) WHERE "doctor_facility_assignments"."is_primary" = 1 AND "doctor_facility_assignments"."valid_until" IS NULL;--> statement-breakpoint
CREATE TABLE `doctor_specialties` (
	`id` text PRIMARY KEY NOT NULL,
	`doctor_id` text NOT NULL,
	`specialty_id` text NOT NULL,
	`is_primary` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`doctor_id`) REFERENCES `doctors`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`specialty_id`) REFERENCES `specialties`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `doctor_specialties_doctor_specialty_unique` ON `doctor_specialties` (`doctor_id`,`specialty_id`);--> statement-breakpoint
CREATE INDEX `doctor_specialties_specialty_id_idx` ON `doctor_specialties` (`specialty_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `doctor_specialties_one_primary_idx` ON `doctor_specialties` (`doctor_id`) WHERE "doctor_specialties"."is_primary" = 1;--> statement-breakpoint
CREATE TABLE `doctors` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text,
	`first_name` text NOT NULL,
	`last_name` text NOT NULL,
	`display_name` text,
	`phone` text,
	`email` text,
	`notes` text,
	`ui_color` text,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`archived_at` text,
	CONSTRAINT "doctors_first_name_not_empty" CHECK(length(trim("doctors"."first_name")) > 0),
	CONSTRAINT "doctors_last_name_not_empty" CHECK(length(trim("doctors"."last_name")) > 0),
	CONSTRAINT "doctors_email_basic_shape" CHECK("doctors"."email" IS NULL OR "doctors"."email" LIKE '%_@_%.%'),
	CONSTRAINT "doctors_ui_color_hex_shape" CHECK("doctors"."ui_color" IS NULL OR (length("doctors"."ui_color") = 7 AND "doctors"."ui_color" GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]')),
	CONSTRAINT "doctors_archived_implies_inactive" CHECK("doctors"."archived_at" IS NULL OR "doctors"."active" = 0)
);
--> statement-breakpoint
CREATE INDEX `doctors_last_name_idx` ON `doctors` (`last_name`);--> statement-breakpoint
CREATE TABLE `medical_facilities` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`facility_type` text NOT NULL,
	`address_id` text,
	`phone` text,
	`email` text,
	`website` text,
	`notes` text,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`archived_at` text,
	FOREIGN KEY (`address_id`) REFERENCES `addresses`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "medical_facilities_name_not_empty" CHECK(length(trim("medical_facilities"."name")) > 0),
	CONSTRAINT "medical_facilities_facility_type_valid" CHECK("medical_facilities"."facility_type" IN ('arztpraxis', 'gemeinschaftspraxis', 'medizinisches_versorgungszentrum', 'krankenhaus', 'klinik', 'labor', 'radiologie', 'physiotherapie', 'apotheke', 'reha_einrichtung', 'sonstige')),
	CONSTRAINT "medical_facilities_email_basic_shape" CHECK("medical_facilities"."email" IS NULL OR "medical_facilities"."email" LIKE '%_@_%.%'),
	CONSTRAINT "medical_facilities_archived_implies_inactive" CHECK("medical_facilities"."archived_at" IS NULL OR "medical_facilities"."active" = 0)
);
--> statement-breakpoint
CREATE INDEX `medical_facilities_name_idx` ON `medical_facilities` (`name`);--> statement-breakpoint
CREATE INDEX `medical_facilities_address_id_idx` ON `medical_facilities` (`address_id`);--> statement-breakpoint
CREATE TABLE `specialties` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`normalized_name` text NOT NULL,
	`description` text,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "specialties_name_not_empty" CHECK(length(trim("specialties"."name")) > 0),
	CONSTRAINT "specialties_normalized_name_not_empty" CHECK(length(trim("specialties"."normalized_name")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `specialties_normalized_name_unique` ON `specialties` (`normalized_name`);