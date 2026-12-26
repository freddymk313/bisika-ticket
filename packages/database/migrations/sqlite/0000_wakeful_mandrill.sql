CREATE TABLE `local_agencies` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`city` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_agencies_org_code_uq` ON `local_agencies` (`organization_id`,`code`);--> statement-breakpoint
CREATE TABLE `local_capacity_allocations` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`departure_id` text NOT NULL,
	`device_id` text NOT NULL,
	`range_start` integer NOT NULL,
	`range_end` integer NOT NULL,
	`consumed_count` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`departure_id`) REFERENCES `local_departures`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_capacity_allocations_range_ck" CHECK("local_capacity_allocations"."range_start" > 0 and "local_capacity_allocations"."range_end" >= "local_capacity_allocations"."range_start"),
	CONSTRAINT "local_capacity_allocations_consumed_ck" CHECK("local_capacity_allocations"."consumed_count" >= 0 and "local_capacity_allocations"."consumed_count" <= ("local_capacity_allocations"."range_end" - "local_capacity_allocations"."range_start" + 1))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_capacity_allocations_departure_device_uq` ON `local_capacity_allocations` (`departure_id`,`device_id`);--> statement-breakpoint
CREATE TABLE `local_cash_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`cash_session_id` text NOT NULL,
	`payment_id` text,
	`recorded_by_user_id` text NOT NULL,
	`kind` text NOT NULL,
	`direction` text NOT NULL,
	`amount` integer NOT NULL,
	`note` text,
	`occurred_at` integer NOT NULL,
	FOREIGN KEY (`cash_session_id`) REFERENCES `local_cash_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`payment_id`) REFERENCES `local_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_cash_movements_amount_positive_ck" CHECK("local_cash_movements"."amount" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_cash_movements_payment_uq` ON `local_cash_movements` (`organization_id`,`payment_id`) WHERE "local_cash_movements"."payment_id" is not null;--> statement-breakpoint
CREATE INDEX `local_cash_movements_session_date_idx` ON `local_cash_movements` (`cash_session_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `local_cash_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`session_group_id` text NOT NULL,
	`organization_id` text NOT NULL,
	`agency_id` text NOT NULL,
	`device_id` text NOT NULL,
	`opened_by_user_id` text NOT NULL,
	`closed_by_user_id` text,
	`currency` text NOT NULL,
	`opening_amount` integer DEFAULT 0 NOT NULL,
	`expected_amount` integer,
	`counted_amount` integer,
	`variance_amount` integer,
	`closing_note` text,
	`opened_at` integer NOT NULL,
	`closed_at` integer,
	FOREIGN KEY (`agency_id`) REFERENCES `local_agencies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`opened_by_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`closed_by_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_cash_sessions_opening_ck" CHECK("local_cash_sessions"."opening_amount" >= 0),
	CONSTRAINT "local_cash_sessions_close_fields_ck" CHECK("local_cash_sessions"."closed_at" is null or ("local_cash_sessions"."expected_amount" is not null and "local_cash_sessions"."counted_amount" is not null and "local_cash_sessions"."variance_amount" is not null and "local_cash_sessions"."closed_by_user_id" is not null)),
	CONSTRAINT "local_cash_sessions_variance_ck" CHECK("local_cash_sessions"."variance_amount" is null or "local_cash_sessions"."variance_amount" = "local_cash_sessions"."counted_amount" - "local_cash_sessions"."expected_amount"),
	CONSTRAINT "local_cash_sessions_variance_note_ck" CHECK("local_cash_sessions"."variance_amount" is null or "local_cash_sessions"."variance_amount" = 0 or ("local_cash_sessions"."closing_note" is not null and trim("local_cash_sessions"."closing_note") <> ''))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_cash_sessions_group_currency_uq` ON `local_cash_sessions` (`organization_id`,`session_group_id`,`currency`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_cash_sessions_one_open_uq` ON `local_cash_sessions` (`organization_id`,`agency_id`,`device_id`,`opened_by_user_id`,`currency`) WHERE "local_cash_sessions"."closed_at" is null;--> statement-breakpoint
CREATE TABLE `local_departures` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`agency_id` text NOT NULL,
	`route_id` text NOT NULL,
	`vehicle_id` text NOT NULL,
	`driver_id` text,
	`reference` text NOT NULL,
	`scheduled_at` integer NOT NULL,
	`ready_at` integer,
	`departed_at` integer,
	`confirmed_by_user_id` text,
	`arrived_at` integer,
	`closed_at` integer,
	`status` text NOT NULL,
	`ready_reason` text,
	`capacity_snapshot` integer NOT NULL,
	`server_updated_at` integer NOT NULL,
	FOREIGN KEY (`agency_id`) REFERENCES `local_agencies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`route_id`) REFERENCES `local_routes`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `local_vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`driver_id`) REFERENCES `local_drivers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`confirmed_by_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_departures_capacity_positive_ck" CHECK("local_departures"."capacity_snapshot" > 0),
	CONSTRAINT "local_departures_human_confirm_ck" CHECK("local_departures"."departed_at" is null or "local_departures"."confirmed_by_user_id" is not null)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_departures_org_reference_uq` ON `local_departures` (`organization_id`,`reference`);--> statement-breakpoint
CREATE INDEX `local_departures_agency_time_idx` ON `local_departures` (`agency_id`,`scheduled_at`);--> statement-breakpoint
CREATE TABLE `local_devices` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`agency_id` text NOT NULL,
	`terminal_code` text NOT NULL,
	`installation_id` text NOT NULL,
	`status` text NOT NULL,
	`last_sync_at` integer,
	FOREIGN KEY (`agency_id`) REFERENCES `local_agencies`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_devices_terminal_code_uq` ON `local_devices` (`organization_id`,`terminal_code`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_devices_installation_uq` ON `local_devices` (`organization_id`,`installation_id`);--> statement-breakpoint
CREATE TABLE `local_drivers` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`full_name` text NOT NULL,
	`phone` text,
	`license_number` text,
	`is_active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE INDEX `local_drivers_org_name_idx` ON `local_drivers` (`organization_id`,`full_name`);--> statement-breakpoint
CREATE TABLE `local_locations` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`code` text,
	`name` text NOT NULL,
	`city` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_locations_org_code_uq` ON `local_locations` (`organization_id`,`code`);--> statement-breakpoint
CREATE TABLE `local_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `local_organizations` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`display_name` text NOT NULL,
	`tagline` text,
	`timezone` text DEFAULT 'Africa/Lubumbashi' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_organizations_slug_uq` ON `local_organizations` (`slug`);--> statement-breakpoint
CREATE TABLE `local_parcel_events` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`parcel_id` text NOT NULL,
	`device_id` text NOT NULL,
	`actor_user_id` text NOT NULL,
	`client_event_id` text NOT NULL,
	`status` text NOT NULL,
	`location_label` text NOT NULL,
	`note` text,
	`client_occurred_at` integer NOT NULL,
	FOREIGN KEY (`parcel_id`) REFERENCES `local_parcels`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`actor_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_parcel_events_device_client_event_uq` ON `local_parcel_events` (`device_id`,`client_event_id`);--> statement-breakpoint
CREATE INDEX `local_parcel_events_parcel_time_idx` ON `local_parcel_events` (`parcel_id`,`client_occurred_at`);--> statement-breakpoint
CREATE TABLE `local_parcels` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`agency_id` text NOT NULL,
	`departure_id` text,
	`device_id` text NOT NULL,
	`recorded_by_user_id` text NOT NULL,
	`destination_location_id` text NOT NULL,
	`client_parcel_id` text NOT NULL,
	`reference` text NOT NULL,
	`local_sequence` integer NOT NULL,
	`sender_name` text NOT NULL,
	`sender_phone` text NOT NULL,
	`recipient_name` text NOT NULL,
	`recipient_phone` text NOT NULL,
	`description` text NOT NULL,
	`weight_grams` integer,
	`fee_amount` integer NOT NULL,
	`fee_currency` text NOT NULL,
	`status` text NOT NULL,
	`client_occurred_at` integer NOT NULL,
	`handed_over_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`agency_id`) REFERENCES `local_agencies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`departure_id`) REFERENCES `local_departures`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`destination_location_id`) REFERENCES `local_locations`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_parcels_fee_nonnegative_ck" CHECK("local_parcels"."fee_amount" >= 0),
	CONSTRAINT "local_parcels_sequence_positive_ck" CHECK("local_parcels"."local_sequence" > 0),
	CONSTRAINT "local_parcels_weight_positive_ck" CHECK("local_parcels"."weight_grams" is null or "local_parcels"."weight_grams" > 0),
	CONSTRAINT "local_parcels_loaded_requires_departure_ck" CHECK("local_parcels"."status" not in ('loaded', 'in_transit') or "local_parcels"."departure_id" is not null),
	CONSTRAINT "local_parcels_handed_over_timestamp_ck" CHECK("local_parcels"."handed_over_at" is null or "local_parcels"."status" = 'handed_over')
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_parcels_device_client_id_uq` ON `local_parcels` (`device_id`,`client_parcel_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_parcels_device_sequence_uq` ON `local_parcels` (`device_id`,`local_sequence`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_parcels_reference_uq` ON `local_parcels` (`organization_id`,`reference`);--> statement-breakpoint
CREATE TABLE `local_payments` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`agency_id` text NOT NULL,
	`sale_id` text,
	`parcel_id` text,
	`cash_session_id` text,
	`device_id` text NOT NULL,
	`recorded_by_user_id` text NOT NULL,
	`client_payment_id` text NOT NULL,
	`method` text NOT NULL,
	`amount` integer NOT NULL,
	`currency` text NOT NULL,
	`external_reference` text,
	`paid_at` integer NOT NULL,
	FOREIGN KEY (`agency_id`) REFERENCES `local_agencies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sale_id`) REFERENCES `local_sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`parcel_id`) REFERENCES `local_parcels`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`cash_session_id`) REFERENCES `local_cash_sessions`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`recorded_by_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_payments_single_parent_ck" CHECK(("local_payments"."sale_id" is not null) <> ("local_payments"."parcel_id" is not null)),
	CONSTRAINT "local_payments_amount_positive_ck" CHECK("local_payments"."amount" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_payments_device_client_payment_uq` ON `local_payments` (`device_id`,`client_payment_id`);--> statement-breakpoint
CREATE TABLE `local_route_fares` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`route_id` text NOT NULL,
	`currency` text NOT NULL,
	`amount` integer NOT NULL,
	`effective_from` integer NOT NULL,
	`effective_to` integer,
	FOREIGN KEY (`route_id`) REFERENCES `local_routes`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_route_fares_amount_positive_ck" CHECK("local_route_fares"."amount" > 0),
	CONSTRAINT "local_route_fares_dates_ck" CHECK("local_route_fares"."effective_to" is null or "local_route_fares"."effective_to" > "local_route_fares"."effective_from")
);
--> statement-breakpoint
CREATE INDEX `local_route_fares_lookup_idx` ON `local_route_fares` (`organization_id`,`route_id`,`currency`,`effective_from`);--> statement-breakpoint
CREATE TABLE `local_routes` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`code` text NOT NULL,
	`origin_location_id` text NOT NULL,
	`destination_location_id` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`origin_location_id`) REFERENCES `local_locations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`destination_location_id`) REFERENCES `local_locations`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_routes_distinct_locations_ck" CHECK("local_routes"."origin_location_id" <> "local_routes"."destination_location_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_routes_org_code_uq` ON `local_routes` (`organization_id`,`code`);--> statement-breakpoint
CREATE TABLE `local_sales` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`agency_id` text NOT NULL,
	`departure_id` text NOT NULL,
	`device_id` text NOT NULL,
	`agent_user_id` text NOT NULL,
	`client_sale_id` text NOT NULL,
	`reference` text NOT NULL,
	`local_sequence` integer NOT NULL,
	`currency` text NOT NULL,
	`total_amount` integer NOT NULL,
	`status` text DEFAULT 'paid' NOT NULL,
	`review_status` text DEFAULT 'clear' NOT NULL,
	`review_reasons` text DEFAULT '[]' NOT NULL,
	`client_occurred_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`agency_id`) REFERENCES `local_agencies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`departure_id`) REFERENCES `local_departures`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`agent_user_id`) REFERENCES `local_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_sales_total_nonnegative_ck" CHECK("local_sales"."total_amount" >= 0),
	CONSTRAINT "local_sales_sequence_positive_ck" CHECK("local_sales"."local_sequence" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_sales_device_client_sale_uq` ON `local_sales` (`device_id`,`client_sale_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_sales_device_sequence_uq` ON `local_sales` (`device_id`,`local_sequence`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_sales_org_reference_uq` ON `local_sales` (`organization_id`,`reference`);--> statement-breakpoint
CREATE TABLE `local_tickets` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`sale_id` text NOT NULL,
	`departure_id` text NOT NULL,
	`issued_by_device_id` text NOT NULL,
	`reference` text NOT NULL,
	`passenger_name` text NOT NULL,
	`passenger_phone` text,
	`boarding_order` integer NOT NULL,
	`fare_amount` integer NOT NULL,
	`currency` text NOT NULL,
	`status` text DEFAULT 'valid' NOT NULL,
	`reprint_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `local_sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`departure_id`) REFERENCES `local_departures`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`issued_by_device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "local_tickets_order_positive_ck" CHECK("local_tickets"."boarding_order" > 0),
	CONSTRAINT "local_tickets_fare_nonnegative_ck" CHECK("local_tickets"."fare_amount" >= 0),
	CONSTRAINT "local_tickets_reprint_nonnegative_ck" CHECK("local_tickets"."reprint_count" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_tickets_departure_order_uq` ON `local_tickets` (`departure_id`,`boarding_order`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_tickets_reference_uq` ON `local_tickets` (`organization_id`,`reference`);--> statement-breakpoint
CREATE TABLE `local_users` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`full_name` text NOT NULL,
	`role` text NOT NULL,
	`status` text NOT NULL,
	`last_validated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `local_vehicles` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`code` text NOT NULL,
	`plate_number` text NOT NULL,
	`capacity` integer NOT NULL,
	`status` text NOT NULL,
	CONSTRAINT "local_vehicles_capacity_positive_ck" CHECK("local_vehicles"."capacity" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_vehicles_org_code_uq` ON `local_vehicles` (`organization_id`,`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_vehicles_org_plate_uq` ON `local_vehicles` (`organization_id`,`plate_number`);--> statement-breakpoint
CREATE TABLE `sync_outbox` (
	`event_id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`device_id` text NOT NULL,
	`local_sequence` integer NOT NULL,
	`event_type` text NOT NULL,
	`payload` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempt_count` integer DEFAULT 0 NOT NULL,
	`next_attempt_at` integer,
	`last_error` text,
	`occurred_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`synced_at` integer,
	FOREIGN KEY (`device_id`) REFERENCES `local_devices`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sync_outbox_sequence_positive_ck" CHECK("sync_outbox"."local_sequence" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sync_outbox_device_sequence_uq` ON `sync_outbox` (`device_id`,`local_sequence`);--> statement-breakpoint
CREATE INDEX `sync_outbox_pending_idx` ON `sync_outbox` (`status`,`next_attempt_at`);--> statement-breakpoint
CREATE TABLE `sync_state` (
	`key` text PRIMARY KEY NOT NULL,
	`cursor` text,
	`last_successful_pull_at` integer,
	`updated_at` integer NOT NULL
);
