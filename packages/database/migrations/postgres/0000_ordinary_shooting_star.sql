CREATE TYPE "public"."audit_action" AS ENUM('create', 'update', 'cancel', 'refund', 'status_change', 'close', 'login', 'logout', 'reprint', 'confirm_departure', 'approve', 'permission_change', 'sync', 'device_register', 'device_revoke', 'platform_access', 'export');--> statement-breakpoint
CREATE TYPE "public"."cash_direction" AS ENUM('in', 'out');--> statement-breakpoint
CREATE TYPE "public"."cash_movement_kind" AS ENUM('opening', 'ticket_payment', 'parcel_payment', 'refund', 'cash_in', 'cash_out', 'adjustment');--> statement-breakpoint
CREATE TYPE "public"."currency" AS ENUM('CDF', 'USD');--> statement-breakpoint
CREATE TYPE "public"."departure_ready_reason" AS ENUM('capacity_reached', 'scheduled_time_reached');--> statement-breakpoint
CREATE TYPE "public"."departure_status" AS ENUM('planned', 'loading', 'ready_to_depart', 'departed', 'arrived', 'cancelled', 'closed');--> statement-breakpoint
CREATE TYPE "public"."device_platform" AS ENUM('android', 'web');--> statement-breakpoint
CREATE TYPE "public"."device_status" AS ENUM('active', 'disabled', 'retired');--> statement-breakpoint
CREATE TYPE "public"."organization_status" AS ENUM('active', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."parcel_status" AS ENUM('registered', 'waiting_for_loading', 'loaded', 'in_transit', 'arrived', 'handed_over', 'exception', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_method" AS ENUM('cash', 'mobile_money', 'bank_transfer', 'other');--> statement-breakpoint
CREATE TYPE "public"."platform_admin_status" AS ENUM('active', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."platform_role" AS ENUM('super_admin', 'support', 'billing_admin');--> statement-breakpoint
CREATE TYPE "public"."review_status" AS ENUM('clear', 'requires_review', 'reviewed');--> statement-breakpoint
CREATE TYPE "public"."sale_status" AS ENUM('paid', 'cancelled', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."sync_change_operation" AS ENUM('upsert', 'delete');--> statement-breakpoint
CREATE TYPE "public"."sync_inbox_status" AS ENUM('accepted', 'requires_review', 'quarantined', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."ticket_status" AS ENUM('valid', 'cancelled', 'refunded');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('owner', 'agency_manager', 'ticket_agent', 'parcel_agent', 'cashier', 'viewer');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('invited', 'active', 'disabled');--> statement-breakpoint
CREATE TYPE "public"."vehicle_status" AS ENUM('active', 'maintenance', 'inactive');--> statement-breakpoint
CREATE TABLE "agencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"code" varchar(16) NOT NULL,
	"name" varchar(120) NOT NULL,
	"city" varchar(100) NOT NULL,
	"address" varchar(240),
	"phone" varchar(32),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "agencies_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "agencies_org_code_uq" UNIQUE("organization_id","code"),
	CONSTRAINT "agencies_code_nonempty_ck" CHECK (btrim("agencies"."code") <> ''),
	CONSTRAINT "agencies_name_nonempty_ck" CHECK (btrim("agencies"."name") <> ''),
	CONSTRAINT "agencies_city_nonempty_ck" CHECK (btrim("agencies"."city") <> '')
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"agency_id" uuid,
	"actor_user_id" uuid,
	"device_id" uuid,
	"platform_admin_id" uuid,
	"action" "audit_action" NOT NULL,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_logs_entity_type_nonempty_ck" CHECK (btrim("audit_logs"."entity_type") <> '')
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"active_agency_id" uuid,
	"token_hash" varchar(128) NOT NULL,
	"ip_address" varchar(64),
	"user_agent" varchar(300),
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_sessions_token_hash_uq" UNIQUE("token_hash"),
	CONSTRAINT "auth_sessions_token_nonempty_ck" CHECK (btrim("auth_sessions"."token_hash") <> '')
);
--> statement-breakpoint
CREATE TABLE "cash_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"cash_session_id" uuid NOT NULL,
	"payment_id" uuid,
	"recorded_by_user_id" uuid NOT NULL,
	"kind" "cash_movement_kind" NOT NULL,
	"direction" "cash_direction" NOT NULL,
	"amount" bigint NOT NULL,
	"note" varchar(500),
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_movements_amount_positive_ck" CHECK ("cash_movements"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "cash_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_group_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"opened_by_user_id" uuid NOT NULL,
	"closed_by_user_id" uuid,
	"currency" "currency" NOT NULL,
	"opening_amount" bigint DEFAULT 0 NOT NULL,
	"expected_amount" bigint,
	"counted_amount" bigint,
	"variance_amount" bigint,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"closing_note" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_sessions_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "cash_sessions_id_org_agency_curr_uq" UNIQUE("id","organization_id","agency_id","currency"),
	CONSTRAINT "cash_sessions_group_currency_uq" UNIQUE("organization_id","session_group_id","currency"),
	CONSTRAINT "cash_sessions_opening_nonnegative_ck" CHECK ("cash_sessions"."opening_amount" >= 0),
	CONSTRAINT "cash_sessions_close_fields_ck" CHECK ("cash_sessions"."closed_at" is null or ("cash_sessions"."expected_amount" is not null and "cash_sessions"."counted_amount" is not null and "cash_sessions"."variance_amount" is not null and "cash_sessions"."closed_by_user_id" is not null and "cash_sessions"."closed_at" >= "cash_sessions"."opened_at")),
	CONSTRAINT "cash_sessions_variance_ck" CHECK ("cash_sessions"."variance_amount" is null or "cash_sessions"."variance_amount" = "cash_sessions"."counted_amount" - "cash_sessions"."expected_amount"),
	CONSTRAINT "cash_sessions_variance_note_required_ck" CHECK ("cash_sessions"."variance_amount" is null or "cash_sessions"."variance_amount" = 0 or ("cash_sessions"."closing_note" is not null and btrim("cash_sessions"."closing_note") <> ''))
);
--> statement-breakpoint
CREATE TABLE "departure_capacity_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"departure_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"range_start" integer NOT NULL,
	"range_end" integer NOT NULL,
	"consumed_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "departure_allocations_departure_device_uq" UNIQUE("departure_id","device_id"),
	CONSTRAINT "departure_allocations_range_ck" CHECK ("departure_capacity_allocations"."range_start" > 0 and "departure_capacity_allocations"."range_end" >= "departure_capacity_allocations"."range_start"),
	CONSTRAINT "departure_allocations_consumed_ck" CHECK ("departure_capacity_allocations"."consumed_count" >= 0 and "departure_capacity_allocations"."consumed_count" <= ("departure_capacity_allocations"."range_end" - "departure_capacity_allocations"."range_start" + 1))
);
--> statement-breakpoint
CREATE TABLE "departures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"route_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"driver_id" uuid,
	"reference" varchar(48) NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"ready_at" timestamp with time zone,
	"departed_at" timestamp with time zone,
	"confirmed_by_user_id" uuid,
	"arrived_at" timestamp with time zone,
	"arrived_by_user_id" uuid,
	"closed_at" timestamp with time zone,
	"closed_by_user_id" uuid,
	"cancelled_at" timestamp with time zone,
	"cancelled_by_user_id" uuid,
	"cancellation_reason" varchar(500),
	"status" "departure_status" DEFAULT 'planned' NOT NULL,
	"ready_reason" "departure_ready_reason",
	"capacity_snapshot" integer NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "departures_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "departures_org_reference_uq" UNIQUE("organization_id","reference"),
	CONSTRAINT "departures_reference_nonempty_ck" CHECK (btrim("departures"."reference") <> ''),
	CONSTRAINT "departures_capacity_positive_ck" CHECK ("departures"."capacity_snapshot" > 0),
	CONSTRAINT "departures_human_confirm_ck" CHECK ("departures"."departed_at" is null or "departures"."confirmed_by_user_id" is not null),
	CONSTRAINT "departures_arrival_after_departure_ck" CHECK ("departures"."arrived_at" is null or ("departures"."departed_at" is not null and "departures"."arrived_at" >= "departures"."departed_at")),
	CONSTRAINT "departures_closed_after_arrival_ck" CHECK ("departures"."closed_at" is null or ("departures"."arrived_at" is not null and "departures"."closed_at" >= "departures"."arrived_at")),
	CONSTRAINT "departures_cancel_fields_ck" CHECK ("departures"."status" <> 'cancelled' or ("departures"."cancelled_at" is not null and "departures"."cancellation_reason" is not null and btrim("departures"."cancellation_reason") <> ''))
);
--> statement-breakpoint
CREATE TABLE "device_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"issued_by_user_id" uuid,
	"expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"revoked_by_user_id" uuid,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "device_tokens_hash_uq" UNIQUE("token_hash"),
	CONSTRAINT "device_tokens_hash_nonempty_ck" CHECK (btrim("device_tokens"."token_hash") <> '')
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"terminal_code" varchar(24) NOT NULL,
	"installation_id" uuid NOT NULL,
	"label" varchar(100) NOT NULL,
	"platform" "device_platform" DEFAULT 'android' NOT NULL,
	"status" "device_status" DEFAULT 'active' NOT NULL,
	"app_version" varchar(32),
	"enrolled_at" timestamp with time zone DEFAULT now() NOT NULL,
	"enrolled_by_user_id" uuid,
	"revoked_at" timestamp with time zone,
	"revoked_by_user_id" uuid,
	"last_seen_at" timestamp with time zone,
	"last_sync_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "devices_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "devices_org_terminal_code_uq" UNIQUE("organization_id","terminal_code"),
	CONSTRAINT "devices_org_installation_uq" UNIQUE("organization_id","installation_id"),
	CONSTRAINT "devices_terminal_code_nonempty_ck" CHECK (btrim("devices"."terminal_code") <> ''),
	CONSTRAINT "devices_label_nonempty_ck" CHECK (btrim("devices"."label") <> '')
);
--> statement-breakpoint
CREATE TABLE "drivers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"phone" varchar(32),
	"license_number" varchar(64),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "drivers_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "drivers_name_nonempty_ck" CHECK (btrim("drivers"."full_name") <> '')
);
--> statement-breakpoint
CREATE TABLE "locations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"code" varchar(16),
	"name" varchar(120) NOT NULL,
	"city" varchar(100) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "locations_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "locations_name_nonempty_ck" CHECK (btrim("locations"."name") <> ''),
	CONSTRAINT "locations_city_nonempty_ck" CHECK (btrim("locations"."city") <> ''),
	CONSTRAINT "locations_code_nonempty_ck" CHECK ("locations"."code" is null or btrim("locations"."code") <> '')
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(80) NOT NULL,
	"legal_name" varchar(180) NOT NULL,
	"display_name" varchar(120) NOT NULL,
	"tagline" varchar(160),
	"rccm" varchar(80),
	"tax_id" varchar(80),
	"address" varchar(240),
	"city" varchar(100),
	"logo_url" varchar(500),
	"plan_code" varchar(48) DEFAULT 'starter' NOT NULL,
	"phone" varchar(32),
	"email" varchar(180),
	"timezone" varchar(64) DEFAULT 'Africa/Lubumbashi' NOT NULL,
	"status" "organization_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizations_slug_nonempty_ck" CHECK (btrim("organizations"."slug") <> ''),
	CONSTRAINT "organizations_slug_format_ck" CHECK ("organizations"."slug" = lower("organizations"."slug")),
	CONSTRAINT "organizations_legal_name_nonempty_ck" CHECK (btrim("organizations"."legal_name") <> ''),
	CONSTRAINT "organizations_display_name_nonempty_ck" CHECK (btrim("organizations"."display_name") <> ''),
	CONSTRAINT "organizations_plan_code_nonempty_ck" CHECK (btrim("organizations"."plan_code") <> '')
);
--> statement-breakpoint
CREATE TABLE "parcel_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"parcel_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"actor_user_id" uuid NOT NULL,
	"client_event_id" uuid NOT NULL,
	"status" "parcel_status" NOT NULL,
	"location_label" varchar(160) NOT NULL,
	"note" varchar(500),
	"client_occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "parcel_events_device_client_event_uq" UNIQUE("device_id","client_event_id"),
	CONSTRAINT "parcel_events_location_nonempty_ck" CHECK (btrim("parcel_events"."location_label") <> '')
);
--> statement-breakpoint
CREATE TABLE "parcels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"departure_id" uuid,
	"device_id" uuid NOT NULL,
	"recorded_by_user_id" uuid NOT NULL,
	"destination_location_id" uuid NOT NULL,
	"client_parcel_id" uuid NOT NULL,
	"reference" varchar(48) NOT NULL,
	"local_sequence" bigint NOT NULL,
	"sender_name" varchar(160) NOT NULL,
	"sender_phone" varchar(32) NOT NULL,
	"recipient_name" varchar(160) NOT NULL,
	"recipient_phone" varchar(32) NOT NULL,
	"description" varchar(400) NOT NULL,
	"weight_grams" integer,
	"fee_amount" bigint NOT NULL,
	"fee_currency" "currency" NOT NULL,
	"status" "parcel_status" DEFAULT 'registered' NOT NULL,
	"client_occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"loaded_at" timestamp with time zone,
	"arrived_at" timestamp with time zone,
	"handed_over_at" timestamp with time zone,
	"handed_over_to_name" varchar(160),
	"cancelled_at" timestamp with time zone,
	"cancelled_by_user_id" uuid,
	"cancellation_reason" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "parcels_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "parcels_id_org_agency_curr_uq" UNIQUE("id","organization_id","agency_id","fee_currency"),
	CONSTRAINT "parcels_org_reference_uq" UNIQUE("organization_id","reference"),
	CONSTRAINT "parcels_device_client_parcel_uq" UNIQUE("device_id","client_parcel_id"),
	CONSTRAINT "parcels_device_sequence_uq" UNIQUE("device_id","local_sequence"),
	CONSTRAINT "parcels_reference_nonempty_ck" CHECK (btrim("parcels"."reference") <> ''),
	CONSTRAINT "parcels_sender_name_nonempty_ck" CHECK (btrim("parcels"."sender_name") <> ''),
	CONSTRAINT "parcels_recipient_name_nonempty_ck" CHECK (btrim("parcels"."recipient_name") <> ''),
	CONSTRAINT "parcels_description_nonempty_ck" CHECK (btrim("parcels"."description") <> ''),
	CONSTRAINT "parcels_fee_nonnegative_ck" CHECK ("parcels"."fee_amount" >= 0),
	CONSTRAINT "parcels_local_sequence_positive_ck" CHECK ("parcels"."local_sequence" > 0),
	CONSTRAINT "parcels_weight_positive_ck" CHECK ("parcels"."weight_grams" is null or "parcels"."weight_grams" > 0),
	CONSTRAINT "parcels_loaded_requires_departure_ck" CHECK ("parcels"."status" not in ('loaded', 'in_transit') or "parcels"."departure_id" is not null),
	CONSTRAINT "parcels_handed_over_timestamp_ck" CHECK ("parcels"."handed_over_at" is null or "parcels"."status" = 'handed_over'),
	CONSTRAINT "parcels_cancel_fields_ck" CHECK ("parcels"."status" <> 'cancelled' or ("parcels"."cancelled_at" is not null and "parcels"."cancellation_reason" is not null and btrim("parcels"."cancellation_reason") <> ''))
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "password_reset_tokens_hash_uq" UNIQUE("token_hash"),
	CONSTRAINT "password_reset_tokens_hash_nonempty_ck" CHECK (btrim("password_reset_tokens"."token_hash") <> '')
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"sale_id" uuid,
	"parcel_id" uuid,
	"cash_session_id" uuid,
	"device_id" uuid NOT NULL,
	"recorded_by_user_id" uuid NOT NULL,
	"client_payment_id" uuid NOT NULL,
	"method" "payment_method" NOT NULL,
	"amount" bigint NOT NULL,
	"currency" "currency" NOT NULL,
	"external_reference" varchar(120),
	"paid_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "payments_device_client_payment_uq" UNIQUE("device_id","client_payment_id"),
	CONSTRAINT "payments_single_parent_ck" CHECK (("payments"."sale_id" is not null) <> ("payments"."parcel_id" is not null)),
	CONSTRAINT "payments_amount_positive_ck" CHECK ("payments"."amount" > 0)
);
--> statement-breakpoint
CREATE TABLE "platform_admins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(180) NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"password_hash" text NOT NULL,
	"role" "platform_role" NOT NULL,
	"status" "platform_admin_status" DEFAULT 'active' NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_admins_email_nonempty_ck" CHECK (btrim("platform_admins"."email") <> ''),
	CONSTRAINT "platform_admins_name_nonempty_ck" CHECK (btrim("platform_admins"."full_name") <> ''),
	CONSTRAINT "platform_admins_password_nonempty_ck" CHECK (btrim("platform_admins"."password_hash") <> '')
);
--> statement-breakpoint
CREATE TABLE "platform_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform_admin_id" uuid NOT NULL,
	"target_organization_id" uuid,
	"action" "audit_action" NOT NULL,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_audit_logs_entity_type_nonempty_ck" CHECK (btrim("platform_audit_logs"."entity_type") <> '')
);
--> statement-breakpoint
CREATE TABLE "platform_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"platform_admin_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"ip_address" varchar(64),
	"user_agent" varchar(300),
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_sessions_token_hash_uq" UNIQUE("token_hash"),
	CONSTRAINT "platform_sessions_token_nonempty_ck" CHECK (btrim("platform_sessions"."token_hash") <> '')
);
--> statement-breakpoint
CREATE TABLE "route_fares" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"route_id" uuid NOT NULL,
	"currency" "currency" NOT NULL,
	"amount" bigint NOT NULL,
	"effective_from" timestamp with time zone DEFAULT now() NOT NULL,
	"effective_to" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "route_fares_amount_positive_ck" CHECK ("route_fares"."amount" > 0),
	CONSTRAINT "route_fares_dates_ck" CHECK ("route_fares"."effective_to" is null or "route_fares"."effective_to" > "route_fares"."effective_from")
);
--> statement-breakpoint
CREATE TABLE "routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"code" varchar(24) NOT NULL,
	"origin_location_id" uuid NOT NULL,
	"destination_location_id" uuid NOT NULL,
	"estimated_minutes" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "routes_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "routes_org_code_uq" UNIQUE("organization_id","code"),
	CONSTRAINT "routes_org_origin_destination_uq" UNIQUE("organization_id","origin_location_id","destination_location_id"),
	CONSTRAINT "routes_code_nonempty_ck" CHECK (btrim("routes"."code") <> ''),
	CONSTRAINT "routes_different_locations_ck" CHECK ("routes"."origin_location_id" <> "routes"."destination_location_id"),
	CONSTRAINT "routes_duration_positive_ck" CHECK ("routes"."estimated_minutes" is null or "routes"."estimated_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "sales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"departure_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"agent_user_id" uuid NOT NULL,
	"client_sale_id" uuid NOT NULL,
	"reference" varchar(48) NOT NULL,
	"local_sequence" bigint NOT NULL,
	"status" "sale_status" DEFAULT 'paid' NOT NULL,
	"review_status" "review_status" DEFAULT 'clear' NOT NULL,
	"review_reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewed_by_user_id" uuid,
	"review_note" varchar(500),
	"currency" "currency" NOT NULL,
	"total_amount" bigint NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancelled_by_user_id" uuid,
	"cancellation_reason" varchar(500),
	"refunded_at" timestamp with time zone,
	"refunded_by_user_id" uuid,
	"refund_reason" varchar(500),
	"client_occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sales_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "sales_id_org_dep_curr_uq" UNIQUE("id","organization_id","departure_id","currency"),
	CONSTRAINT "sales_id_org_agency_curr_uq" UNIQUE("id","organization_id","agency_id","currency"),
	CONSTRAINT "sales_org_reference_uq" UNIQUE("organization_id","reference"),
	CONSTRAINT "sales_device_client_sale_uq" UNIQUE("device_id","client_sale_id"),
	CONSTRAINT "sales_device_sequence_uq" UNIQUE("device_id","local_sequence"),
	CONSTRAINT "sales_reference_nonempty_ck" CHECK (btrim("sales"."reference") <> ''),
	CONSTRAINT "sales_total_nonnegative_ck" CHECK ("sales"."total_amount" >= 0),
	CONSTRAINT "sales_local_sequence_positive_ck" CHECK ("sales"."local_sequence" > 0),
	CONSTRAINT "sales_cancel_fields_ck" CHECK ("sales"."status" <> 'cancelled' or ("sales"."cancelled_at" is not null and "sales"."cancellation_reason" is not null and btrim("sales"."cancellation_reason") <> '')),
	CONSTRAINT "sales_refund_fields_ck" CHECK ("sales"."status" <> 'refunded' or ("sales"."refunded_at" is not null and "sales"."refund_reason" is not null and btrim("sales"."refund_reason") <> ''))
);
--> statement-breakpoint
CREATE TABLE "sync_changes" (
	"cursor" bigint PRIMARY KEY GENERATED BY DEFAULT AS IDENTITY (sequence name "sync_changes_cursor_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"organization_id" uuid NOT NULL,
	"agency_id" uuid,
	"entity_type" varchar(64) NOT NULL,
	"entity_id" uuid NOT NULL,
	"operation" "sync_change_operation" DEFAULT 'upsert' NOT NULL,
	"payload" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sync_changes_entity_type_nonempty_ck" CHECK (btrim("sync_changes"."entity_type") <> '')
);
--> statement-breakpoint
CREATE TABLE "sync_inbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"event_id" uuid NOT NULL,
	"local_sequence" bigint NOT NULL,
	"event_type" varchar(80) NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "sync_inbox_status" DEFAULT 'accepted' NOT NULL,
	"reasons" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	CONSTRAINT "sync_inbox_device_event_uq" UNIQUE("device_id","event_id"),
	CONSTRAINT "sync_inbox_device_sequence_uq" UNIQUE("device_id","local_sequence"),
	CONSTRAINT "sync_inbox_sequence_positive_ck" CHECK ("sync_inbox"."local_sequence" > 0),
	CONSTRAINT "sync_inbox_event_type_nonempty_ck" CHECK (btrim("sync_inbox"."event_type") <> '')
);
--> statement-breakpoint
CREATE TABLE "ticket_reprints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"ticket_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"printed_by_user_id" uuid NOT NULL,
	"reprint_number" integer NOT NULL,
	"reason" varchar(300),
	"printed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ticket_reprints_ticket_num_uq" UNIQUE("ticket_id","reprint_number"),
	CONSTRAINT "ticket_reprints_num_positive_ck" CHECK ("ticket_reprints"."reprint_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"sale_id" uuid NOT NULL,
	"departure_id" uuid NOT NULL,
	"issued_by_device_id" uuid NOT NULL,
	"reference" varchar(48) NOT NULL,
	"passenger_name" varchar(160) NOT NULL,
	"passenger_phone" varchar(32),
	"boarding_order" integer NOT NULL,
	"fare_amount" bigint NOT NULL,
	"currency" "currency" NOT NULL,
	"status" "ticket_status" DEFAULT 'valid' NOT NULL,
	"reprint_count" integer DEFAULT 0 NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancelled_by_user_id" uuid,
	"cancellation_reason" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "tickets_org_reference_uq" UNIQUE("organization_id","reference"),
	CONSTRAINT "tickets_departure_boarding_order_uq" UNIQUE("departure_id","boarding_order"),
	CONSTRAINT "tickets_reference_nonempty_ck" CHECK (btrim("tickets"."reference") <> ''),
	CONSTRAINT "tickets_boarding_order_positive_ck" CHECK ("tickets"."boarding_order" > 0),
	CONSTRAINT "tickets_fare_nonnegative_ck" CHECK ("tickets"."fare_amount" >= 0),
	CONSTRAINT "tickets_passenger_name_nonempty_ck" CHECK (btrim("tickets"."passenger_name") <> ''),
	CONSTRAINT "tickets_reprint_count_nonnegative_ck" CHECK ("tickets"."reprint_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user_agencies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"agency_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_agencies_user_agency_uq" UNIQUE("user_id","agency_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"email" varchar(180) NOT NULL,
	"full_name" varchar(160) NOT NULL,
	"phone" varchar(32),
	"password_hash" text,
	"role" "user_role" NOT NULL,
	"status" "user_status" DEFAULT 'invited' NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "users_email_nonempty_ck" CHECK (btrim("users"."email") <> ''),
	CONSTRAINT "users_name_nonempty_ck" CHECK (btrim("users"."full_name") <> '')
);
--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"home_agency_id" uuid,
	"code" varchar(24) NOT NULL,
	"plate_number" varchar(24) NOT NULL,
	"make" varchar(60),
	"model" varchar(60),
	"capacity" integer NOT NULL,
	"status" "vehicle_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicles_id_org_uq" UNIQUE("id","organization_id"),
	CONSTRAINT "vehicles_org_code_uq" UNIQUE("organization_id","code"),
	CONSTRAINT "vehicles_org_plate_uq" UNIQUE("organization_id","plate_number"),
	CONSTRAINT "vehicles_code_nonempty_ck" CHECK (btrim("vehicles"."code") <> ''),
	CONSTRAINT "vehicles_plate_nonempty_ck" CHECK (btrim("vehicles"."plate_number") <> ''),
	CONSTRAINT "vehicles_capacity_positive_ck" CHECK ("vehicles"."capacity" > 0)
);
--> statement-breakpoint
ALTER TABLE "agencies" ADD CONSTRAINT "agencies_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_platform_admin_id_platform_admins_id_fk" FOREIGN KEY ("platform_admin_id") REFERENCES "public"."platform_admins"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_org_fk" FOREIGN KEY ("actor_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_org_fk" FOREIGN KEY ("user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_agency_org_fk" FOREIGN KEY ("active_agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_session_org_fk" FOREIGN KEY ("cash_session_id","organization_id") REFERENCES "public"."cash_sessions"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_payment_org_fk" FOREIGN KEY ("payment_id","organization_id") REFERENCES "public"."payments"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_user_org_fk" FOREIGN KEY ("recorded_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_sessions" ADD CONSTRAINT "cash_sessions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_sessions" ADD CONSTRAINT "cash_sessions_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_sessions" ADD CONSTRAINT "cash_sessions_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_sessions" ADD CONSTRAINT "cash_sessions_opened_by_org_fk" FOREIGN KEY ("opened_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_sessions" ADD CONSTRAINT "cash_sessions_closed_by_org_fk" FOREIGN KEY ("closed_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departure_capacity_allocations" ADD CONSTRAINT "departure_capacity_allocations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departure_capacity_allocations" ADD CONSTRAINT "departure_allocations_departure_org_fk" FOREIGN KEY ("departure_id","organization_id") REFERENCES "public"."departures"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departure_capacity_allocations" ADD CONSTRAINT "departure_allocations_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_route_org_fk" FOREIGN KEY ("route_id","organization_id") REFERENCES "public"."routes"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_vehicle_org_fk" FOREIGN KEY ("vehicle_id","organization_id") REFERENCES "public"."vehicles"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_driver_org_fk" FOREIGN KEY ("driver_id","organization_id") REFERENCES "public"."drivers"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_confirmed_by_org_fk" FOREIGN KEY ("confirmed_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_arrived_by_org_fk" FOREIGN KEY ("arrived_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_closed_by_org_fk" FOREIGN KEY ("closed_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departures" ADD CONSTRAINT "departures_cancelled_by_org_fk" FOREIGN KEY ("cancelled_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_issued_by_org_fk" FOREIGN KEY ("issued_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_revoked_by_org_fk" FOREIGN KEY ("revoked_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_enrolled_by_org_fk" FOREIGN KEY ("enrolled_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_revoked_by_org_fk" FOREIGN KEY ("revoked_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drivers" ADD CONSTRAINT "drivers_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "locations" ADD CONSTRAINT "locations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcel_events" ADD CONSTRAINT "parcel_events_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcel_events" ADD CONSTRAINT "parcel_events_parcel_org_fk" FOREIGN KEY ("parcel_id","organization_id") REFERENCES "public"."parcels"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcel_events" ADD CONSTRAINT "parcel_events_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcel_events" ADD CONSTRAINT "parcel_events_actor_org_fk" FOREIGN KEY ("actor_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_departure_org_fk" FOREIGN KEY ("departure_id","organization_id") REFERENCES "public"."departures"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_recorder_org_fk" FOREIGN KEY ("recorded_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_destination_org_fk" FOREIGN KEY ("destination_location_id","organization_id") REFERENCES "public"."locations"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_cancelled_by_org_fk" FOREIGN KEY ("cancelled_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_org_fk" FOREIGN KEY ("user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_sale_org_agency_curr_fk" FOREIGN KEY ("sale_id","organization_id","agency_id","currency") REFERENCES "public"."sales"("id","organization_id","agency_id","currency") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_parcel_org_agency_curr_fk" FOREIGN KEY ("parcel_id","organization_id","agency_id","currency") REFERENCES "public"."parcels"("id","organization_id","agency_id","fee_currency") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_cash_session_org_agency_curr_fk" FOREIGN KEY ("cash_session_id","organization_id","agency_id","currency") REFERENCES "public"."cash_sessions"("id","organization_id","agency_id","currency") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_recorder_org_fk" FOREIGN KEY ("recorded_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_audit_logs" ADD CONSTRAINT "platform_audit_logs_platform_admin_id_platform_admins_id_fk" FOREIGN KEY ("platform_admin_id") REFERENCES "public"."platform_admins"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_sessions" ADD CONSTRAINT "platform_sessions_platform_admin_id_platform_admins_id_fk" FOREIGN KEY ("platform_admin_id") REFERENCES "public"."platform_admins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_fares" ADD CONSTRAINT "route_fares_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "route_fares" ADD CONSTRAINT "route_fares_route_org_fk" FOREIGN KEY ("route_id","organization_id") REFERENCES "public"."routes"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routes" ADD CONSTRAINT "routes_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routes" ADD CONSTRAINT "routes_origin_location_org_fk" FOREIGN KEY ("origin_location_id","organization_id") REFERENCES "public"."locations"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routes" ADD CONSTRAINT "routes_destination_location_org_fk" FOREIGN KEY ("destination_location_id","organization_id") REFERENCES "public"."locations"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_departure_org_fk" FOREIGN KEY ("departure_id","organization_id") REFERENCES "public"."departures"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_agent_org_fk" FOREIGN KEY ("agent_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_reviewed_by_org_fk" FOREIGN KEY ("reviewed_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_cancelled_by_org_fk" FOREIGN KEY ("cancelled_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sales" ADD CONSTRAINT "sales_refunded_by_org_fk" FOREIGN KEY ("refunded_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_changes" ADD CONSTRAINT "sync_changes_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_changes" ADD CONSTRAINT "sync_changes_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_inbox" ADD CONSTRAINT "sync_inbox_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_inbox" ADD CONSTRAINT "sync_inbox_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_reprints" ADD CONSTRAINT "ticket_reprints_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_reprints" ADD CONSTRAINT "ticket_reprints_ticket_org_fk" FOREIGN KEY ("ticket_id","organization_id") REFERENCES "public"."tickets"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_reprints" ADD CONSTRAINT "ticket_reprints_device_org_fk" FOREIGN KEY ("device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_reprints" ADD CONSTRAINT "ticket_reprints_user_org_fk" FOREIGN KEY ("printed_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_sale_org_dep_curr_fk" FOREIGN KEY ("sale_id","organization_id","departure_id","currency") REFERENCES "public"."sales"("id","organization_id","departure_id","currency") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_departure_org_fk" FOREIGN KEY ("departure_id","organization_id") REFERENCES "public"."departures"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_device_org_fk" FOREIGN KEY ("issued_by_device_id","organization_id") REFERENCES "public"."devices"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_cancelled_by_org_fk" FOREIGN KEY ("cancelled_by_user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_agencies" ADD CONSTRAINT "user_agencies_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_agencies" ADD CONSTRAINT "user_agencies_user_org_fk" FOREIGN KEY ("user_id","organization_id") REFERENCES "public"."users"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_agencies" ADD CONSTRAINT "user_agencies_agency_org_fk" FOREIGN KEY ("agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_home_agency_org_fk" FOREIGN KEY ("home_agency_id","organization_id") REFERENCES "public"."agencies"("id","organization_id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "agencies_org_city_idx" ON "agencies" USING btree ("organization_id","city");--> statement-breakpoint
CREATE INDEX "agencies_org_active_idx" ON "agencies" USING btree ("organization_id","is_active");--> statement-breakpoint
CREATE INDEX "audit_logs_org_entity_idx" ON "audit_logs" USING btree ("organization_id","entity_type","entity_id");--> statement-breakpoint
CREATE INDEX "audit_logs_org_occurred_idx" ON "audit_logs" USING btree ("organization_id","occurred_at");--> statement-breakpoint
CREATE INDEX "audit_logs_org_agency_occurred_idx" ON "audit_logs" USING btree ("organization_id","agency_id","occurred_at");--> statement-breakpoint
CREATE INDEX "auth_sessions_org_user_idx" ON "auth_sessions" USING btree ("organization_id","user_id","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "cash_movements_org_payment_uq" ON "cash_movements" USING btree ("organization_id","payment_id") WHERE "cash_movements"."payment_id" is not null;--> statement-breakpoint
CREATE INDEX "cash_movements_session_date_idx" ON "cash_movements" USING btree ("cash_session_id","occurred_at");--> statement-breakpoint
CREATE INDEX "cash_movements_org_occurred_idx" ON "cash_movements" USING btree ("organization_id","occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "cash_sessions_one_open_currency_uq" ON "cash_sessions" USING btree ("organization_id","agency_id","device_id","opened_by_user_id","currency") WHERE "cash_sessions"."closed_at" is null;--> statement-breakpoint
CREATE INDEX "cash_sessions_org_agency_opened_idx" ON "cash_sessions" USING btree ("organization_id","agency_id","opened_at");--> statement-breakpoint
CREATE INDEX "departure_allocations_org_departure_idx" ON "departure_capacity_allocations" USING btree ("organization_id","departure_id");--> statement-breakpoint
CREATE INDEX "departures_org_scheduled_idx" ON "departures" USING btree ("organization_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "departures_org_agency_status_idx" ON "departures" USING btree ("organization_id","agency_id","status");--> statement-breakpoint
CREATE INDEX "departures_org_route_scheduled_idx" ON "departures" USING btree ("organization_id","route_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "device_tokens_org_device_idx" ON "device_tokens" USING btree ("organization_id","device_id");--> statement-breakpoint
CREATE INDEX "devices_org_agency_status_idx" ON "devices" USING btree ("organization_id","agency_id","status");--> statement-breakpoint
CREATE INDEX "drivers_org_name_idx" ON "drivers" USING btree ("organization_id","full_name");--> statement-breakpoint
CREATE INDEX "drivers_org_active_idx" ON "drivers" USING btree ("organization_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "locations_org_code_uq" ON "locations" USING btree ("organization_id","code");--> statement-breakpoint
CREATE INDEX "locations_org_city_idx" ON "locations" USING btree ("organization_id","city");--> statement-breakpoint
CREATE INDEX "locations_org_active_idx" ON "locations" USING btree ("organization_id","is_active");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_slug_uq" ON "organizations" USING btree (lower("slug"));--> statement-breakpoint
CREATE INDEX "organizations_status_idx" ON "organizations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "parcel_events_history_idx" ON "parcel_events" USING btree ("organization_id","parcel_id","client_occurred_at");--> statement-breakpoint
CREATE INDEX "parcels_org_agency_status_idx" ON "parcels" USING btree ("organization_id","agency_id","status");--> statement-breakpoint
CREATE INDEX "parcels_org_departure_idx" ON "parcels" USING btree ("organization_id","departure_id");--> statement-breakpoint
CREATE INDEX "parcels_org_destination_idx" ON "parcels" USING btree ("organization_id","destination_location_id");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_org_user_idx" ON "password_reset_tokens" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_org_method_external_ref_uq" ON "payments" USING btree ("organization_id","method","external_reference") WHERE "payments"."external_reference" is not null;--> statement-breakpoint
CREATE INDEX "payments_org_paid_at_idx" ON "payments" USING btree ("organization_id","paid_at");--> statement-breakpoint
CREATE INDEX "payments_org_agency_paid_at_idx" ON "payments" USING btree ("organization_id","agency_id","paid_at");--> statement-breakpoint
CREATE INDEX "payments_org_sale_idx" ON "payments" USING btree ("organization_id","sale_id");--> statement-breakpoint
CREATE INDEX "payments_org_parcel_idx" ON "payments" USING btree ("organization_id","parcel_id");--> statement-breakpoint
CREATE UNIQUE INDEX "platform_admins_email_uq" ON "platform_admins" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "platform_admins_status_idx" ON "platform_admins" USING btree ("status");--> statement-breakpoint
CREATE INDEX "platform_audit_logs_admin_occurred_idx" ON "platform_audit_logs" USING btree ("platform_admin_id","occurred_at");--> statement-breakpoint
CREATE INDEX "platform_audit_logs_target_org_idx" ON "platform_audit_logs" USING btree ("target_organization_id","occurred_at");--> statement-breakpoint
CREATE INDEX "platform_sessions_admin_idx" ON "platform_sessions" USING btree ("platform_admin_id","expires_at");--> statement-breakpoint
CREATE INDEX "route_fares_lookup_idx" ON "route_fares" USING btree ("organization_id","route_id","currency","effective_from");--> statement-breakpoint
CREATE INDEX "routes_org_active_idx" ON "routes" USING btree ("organization_id","is_active");--> statement-breakpoint
CREATE INDEX "sales_org_agency_occurred_idx" ON "sales" USING btree ("organization_id","agency_id","client_occurred_at");--> statement-breakpoint
CREATE INDEX "sales_org_departure_idx" ON "sales" USING btree ("organization_id","departure_id");--> statement-breakpoint
CREATE INDEX "sales_org_review_idx" ON "sales" USING btree ("organization_id","review_status");--> statement-breakpoint
CREATE INDEX "sync_changes_org_cursor_idx" ON "sync_changes" USING btree ("organization_id","cursor");--> statement-breakpoint
CREATE INDEX "sync_changes_org_agency_cursor_idx" ON "sync_changes" USING btree ("organization_id","agency_id","cursor");--> statement-breakpoint
CREATE INDEX "sync_inbox_org_status_received_idx" ON "sync_inbox" USING btree ("organization_id","status","received_at");--> statement-breakpoint
CREATE INDEX "ticket_reprints_org_ticket_idx" ON "ticket_reprints" USING btree ("organization_id","ticket_id");--> statement-breakpoint
CREATE INDEX "tickets_org_sale_idx" ON "tickets" USING btree ("organization_id","sale_id");--> statement-breakpoint
CREATE INDEX "tickets_org_departure_status_idx" ON "tickets" USING btree ("organization_id","departure_id","status");--> statement-breakpoint
CREATE INDEX "user_agencies_org_user_idx" ON "user_agencies" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "user_agencies_org_agency_idx" ON "user_agencies" USING btree ("organization_id","agency_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_org_email_uq" ON "users" USING btree ("organization_id",lower("email"));--> statement-breakpoint
CREATE INDEX "users_org_status_idx" ON "users" USING btree ("organization_id","status");--> statement-breakpoint
CREATE INDEX "users_org_role_idx" ON "users" USING btree ("organization_id","role");--> statement-breakpoint
CREATE INDEX "users_lower_email_idx" ON "users" USING btree (lower("email"));--> statement-breakpoint
CREATE INDEX "vehicles_org_status_idx" ON "vehicles" USING btree ("organization_id","status");