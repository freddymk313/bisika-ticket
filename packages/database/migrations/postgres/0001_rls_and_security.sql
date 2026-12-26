-- Bisika Ticket V1.0 — PostgreSQL Row-Level Security, Roles, Financial Protection & Integrity
-- Applied ONLY by the migration owner role (DATABASE_URL_UNPOOLED).
-- Runtime connections MUST use a non-owner role granted `bisika_app` (NOBYPASSRLS).

CREATE EXTENSION IF NOT EXISTS btree_gist;--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 1. Non-overlapping exclusion constraints (capacity ranges & fare windows)
-- --------------------------------------------------------------------------
ALTER TABLE "departure_capacity_allocations"
  ADD CONSTRAINT "departure_allocations_non_overlap_excl"
  EXCLUDE USING gist (
    "departure_id" WITH =,
    int4range("range_start", "range_end", '[]') WITH &&
  );--> statement-breakpoint

ALTER TABLE "route_fares"
  ADD CONSTRAINT "route_fares_non_overlap_excl"
  EXCLUDE USING gist (
    "organization_id" WITH =,
    "route_id" WITH =,
    "currency" WITH =,
    tstzrange("effective_from", COALESCE("effective_to", 'infinity'::timestamptz), '[)') WITH &&
  );--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 2. Runtime database role separation (least privilege, NOBYPASSRLS)
-- --------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bisika_app') THEN
    CREATE ROLE bisika_app NOLOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
  END IF;
END
$$;--> statement-breakpoint

-- Revoke implicit PUBLIC privileges on application tables/sequences.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO bisika_app;--> statement-breakpoint
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bisika_app;--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 3. Fail-closed transaction-local tenant & platform context helpers
--    Always read with missing_ok = true and coerce blank strings to NULL so
--    missing context ALWAYS denies access (fail-closed).
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.app_current_org_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT CASE
    WHEN current_setting('app.platform_admin_mode', true) = 'true' THEN NULL::uuid
    WHEN btrim(COALESCE(current_setting('app.current_organization_id', true), '')) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN btrim(current_setting('app.current_organization_id', true))::uuid
    ELSE NULL::uuid
  END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.app_current_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT CASE
    WHEN btrim(COALESCE(current_setting('app.current_user_id', true), '')) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN btrim(current_setting('app.current_user_id', true))::uuid
    ELSE NULL::uuid
  END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.app_current_platform_admin_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT CASE
    WHEN btrim(COALESCE(current_setting('app.current_platform_admin_id', true), '')) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN btrim(current_setting('app.current_platform_admin_id', true))::uuid
    ELSE NULL::uuid
  END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.app_is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  SELECT current_setting('app.platform_admin_mode', true) = 'true'
    AND public.app_current_platform_admin_id() IS NOT NULL
    AND btrim(COALESCE(current_setting('app.current_organization_id', true), '')) = '';
$$;--> statement-breakpoint

GRANT EXECUTE ON FUNCTION public.app_current_org_id() TO bisika_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.app_current_user_id() TO bisika_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.app_current_platform_admin_id() TO bisika_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.app_is_platform_admin() TO bisika_app;--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 4. Immutability & anti-deletion triggers for financial & audit records
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bisika_forbid_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'immutable_record: % on table % is prohibited by policy', TG_OP, TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.bisika_forbid_delete()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'delete_prohibited: DELETE on table % is prohibited; use status cancellation or compensating entries', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;--> statement-breakpoint

-- Strictly append-only (no UPDATE, no DELETE)
CREATE TRIGGER payments_immutable_trg
  BEFORE UPDATE OR DELETE ON "payments"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_mutation();--> statement-breakpoint

CREATE TRIGGER cash_movements_immutable_trg
  BEFORE UPDATE OR DELETE ON "cash_movements"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_mutation();--> statement-breakpoint

CREATE TRIGGER parcel_events_immutable_trg
  BEFORE UPDATE OR DELETE ON "parcel_events"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_mutation();--> statement-breakpoint

CREATE TRIGGER ticket_reprints_immutable_trg
  BEFORE UPDATE OR DELETE ON "ticket_reprints"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_mutation();--> statement-breakpoint

CREATE TRIGGER audit_logs_immutable_trg
  BEFORE UPDATE OR DELETE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_mutation();--> statement-breakpoint

CREATE TRIGGER platform_audit_logs_immutable_trg
  BEFORE UPDATE OR DELETE ON "platform_audit_logs"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_mutation();--> statement-breakpoint

CREATE TRIGGER sync_changes_immutable_trg
  BEFORE UPDATE OR DELETE ON "sync_changes"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_mutation();--> statement-breakpoint

-- Soft-status financial/operational records (no physical DELETE)
CREATE TRIGGER sales_no_delete_trg
  BEFORE DELETE ON "sales"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_delete();--> statement-breakpoint

CREATE TRIGGER tickets_no_delete_trg
  BEFORE DELETE ON "tickets"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_delete();--> statement-breakpoint

CREATE TRIGGER parcels_no_delete_trg
  BEFORE DELETE ON "parcels"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_delete();--> statement-breakpoint

CREATE TRIGGER cash_sessions_no_delete_trg
  BEFORE DELETE ON "cash_sessions"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_delete();--> statement-breakpoint

CREATE TRIGGER organizations_no_delete_trg
  BEFORE DELETE ON "organizations"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_forbid_delete();--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 5. Gap-safe per-organization serialization for sync_changes pull cursor
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bisika_serialize_sync_changes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('bisika_sync_changes:' || NEW.organization_id::text));
  RETURN NEW;
END;
$$;--> statement-breakpoint

CREATE TRIGGER sync_changes_serialize_insert_trg
  BEFORE INSERT ON "sync_changes"
  FOR EACH ROW EXECUTE FUNCTION public.bisika_serialize_sync_changes();--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 6. Explicit least-privilege table grants to bisika_app
-- --------------------------------------------------------------------------
-- Platform admin tables (further guarded by RLS requiring app_is_platform_admin())
GRANT SELECT, INSERT, UPDATE ON "platform_admins", "platform_sessions" TO bisika_app;--> statement-breakpoint
GRANT SELECT, INSERT ON "platform_audit_logs" TO bisika_app;--> statement-breakpoint

-- Organizations (no DELETE)
GRANT SELECT, INSERT, UPDATE ON "organizations" TO bisika_app;--> statement-breakpoint

-- Mutable tenant master/config/session tables
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "user_agencies",
  "auth_sessions",
  "password_reset_tokens",
  "device_tokens",
  "departure_capacity_allocations"
TO bisika_app;--> statement-breakpoint

GRANT SELECT, INSERT, UPDATE ON
  "agencies",
  "users",
  "devices",
  "locations",
  "routes",
  "route_fares",
  "vehicles",
  "drivers",
  "departures",
  "sales",
  "tickets",
  "parcels",
  "cash_sessions",
  "sync_inbox"
TO bisika_app;--> statement-breakpoint

-- Strictly append-only financial, history & audit tables (SELECT + INSERT only)
GRANT SELECT, INSERT ON
  "payments",
  "cash_movements",
  "parcel_events",
  "ticket_reprints",
  "audit_logs",
  "sync_changes"
TO bisika_app;--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 7. Enable & FORCE Row-Level Security on ALL tables
-- --------------------------------------------------------------------------
-- 7a. Platform administration tables (strictly isolated from company tenants)
ALTER TABLE "platform_admins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_admins" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_admins_isolation_pol" ON "platform_admins"
  FOR ALL
  USING (public.app_is_platform_admin())
  WITH CHECK (public.app_is_platform_admin());--> statement-breakpoint

ALTER TABLE "platform_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_sessions" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_sessions_isolation_pol" ON "platform_sessions"
  FOR ALL
  USING (public.app_is_platform_admin())
  WITH CHECK (public.app_is_platform_admin());--> statement-breakpoint

ALTER TABLE "platform_audit_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "platform_audit_logs" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "platform_audit_logs_isolation_pol" ON "platform_audit_logs"
  FOR ALL
  USING (public.app_is_platform_admin())
  WITH CHECK (public.app_is_platform_admin());--> statement-breakpoint

-- 7b. Organizations (tenant reads/updates own row; platform admin manages lifecycle)
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "organizations_select_pol" ON "organizations"
  FOR SELECT
  USING (id = public.app_current_org_id() OR public.app_is_platform_admin());--> statement-breakpoint
CREATE POLICY "organizations_insert_pol" ON "organizations"
  FOR INSERT
  WITH CHECK (public.app_is_platform_admin());--> statement-breakpoint
CREATE POLICY "organizations_update_pol" ON "organizations"
  FOR UPDATE
  USING (id = public.app_current_org_id() OR public.app_is_platform_admin())
  WITH CHECK (id = public.app_current_org_id() OR public.app_is_platform_admin());--> statement-breakpoint
CREATE POLICY "organizations_delete_pol" ON "organizations"
  FOR DELETE
  USING (false);--> statement-breakpoint

-- 7c. All tenant-owned operational & financial tables (fail-closed strict org isolation)
DO $$
DECLARE
  tbl text;
  tenant_tables text[] := ARRAY[
    'agencies',
    'users',
    'user_agencies',
    'auth_sessions',
    'password_reset_tokens',
    'devices',
    'device_tokens',
    'locations',
    'routes',
    'route_fares',
    'vehicles',
    'drivers',
    'departures',
    'departure_capacity_allocations',
    'sales',
    'tickets',
    'ticket_reprints',
    'parcels',
    'parcel_events',
    'cash_sessions',
    'payments',
    'cash_movements',
    'sync_inbox',
    'sync_changes',
    'audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL USING (organization_id = public.app_current_org_id()) WITH CHECK (organization_id = public.app_current_org_id())',
      tbl || '_tenant_isolation_pol',
      tbl
    );
  END LOOP;
END
$$;--> statement-breakpoint

-- --------------------------------------------------------------------------
-- 8. Narrow SECURITY DEFINER pre-auth lookup functions (no broad bypass)
--    Used exclusively to resolve an identity/session BEFORE tenant context
--    can be set. Always run with locked search_path and return minimal columns.
-- --------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bisika_resolve_auth_session(p_token_hash text)
RETURNS TABLE (
  session_id uuid,
  organization_id uuid,
  user_id uuid,
  active_agency_id uuid,
  role public.user_role,
  user_status public.user_status,
  org_status public.organization_status,
  assigned_agency_ids uuid[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    s.id,
    s.organization_id,
    s.user_id,
    s.active_agency_id,
    u.role,
    u.status,
    o.status,
    COALESCE(
      ARRAY(
        SELECT ua.agency_id
        FROM public.user_agencies ua
        WHERE ua.organization_id = s.organization_id
          AND ua.user_id = s.user_id
        ORDER BY ua.agency_id
      ),
      ARRAY[]::uuid[]
    )
  FROM public.auth_sessions s
  INNER JOIN public.users u
    ON u.id = s.user_id AND u.organization_id = s.organization_id
  INNER JOIN public.organizations o
    ON o.id = s.organization_id
  WHERE s.token_hash = p_token_hash
    AND s.revoked_at IS NULL
    AND s.expires_at > now()
  LIMIT 1;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.bisika_resolve_platform_session(p_token_hash text)
RETURNS TABLE (
  session_id uuid,
  platform_admin_id uuid,
  role public.platform_role,
  status public.platform_admin_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    ps.id,
    ps.platform_admin_id,
    pa.role,
    pa.status
  FROM public.platform_sessions ps
  INNER JOIN public.platform_admins pa
    ON pa.id = ps.platform_admin_id
  WHERE ps.token_hash = p_token_hash
    AND ps.revoked_at IS NULL
    AND ps.expires_at > now()
  LIMIT 1;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.bisika_lookup_login_user(p_org_slug text, p_email text)
RETURNS TABLE (
  user_id uuid,
  organization_id uuid,
  org_status public.organization_status,
  user_status public.user_status,
  role public.user_role,
  password_hash text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    u.id,
    u.organization_id,
    o.status,
    u.status,
    u.role,
    u.password_hash
  FROM public.organizations o
  INNER JOIN public.users u
    ON u.organization_id = o.id
  WHERE lower(o.slug) = lower(btrim(p_org_slug))
    AND lower(u.email) = lower(btrim(p_email))
  LIMIT 1;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.bisika_lookup_platform_admin_login(p_email text)
RETURNS TABLE (
  platform_admin_id uuid,
  role public.platform_role,
  status public.platform_admin_status,
  password_hash text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    pa.id,
    pa.role,
    pa.status,
    pa.password_hash
  FROM public.platform_admins pa
  WHERE lower(pa.email) = lower(btrim(p_email))
  LIMIT 1;
$$;--> statement-breakpoint

CREATE OR REPLACE FUNCTION public.bisika_resolve_device_token(p_token_hash text)
RETURNS TABLE (
  device_id uuid,
  organization_id uuid,
  agency_id uuid,
  terminal_code varchar,
  device_status public.device_status,
  org_status public.organization_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    d.id,
    d.organization_id,
    d.agency_id,
    d.terminal_code,
    d.status,
    o.status
  FROM public.device_tokens dt
  INNER JOIN public.devices d
    ON d.id = dt.device_id AND d.organization_id = dt.organization_id
  INNER JOIN public.organizations o
    ON o.id = dt.organization_id
  WHERE dt.token_hash = p_token_hash
    AND dt.revoked_at IS NULL
    AND (dt.expires_at IS NULL OR dt.expires_at > now())
    AND d.revoked_at IS NULL
  LIMIT 1;
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION public.bisika_resolve_auth_session(text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.bisika_resolve_platform_session(text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.bisika_lookup_login_user(text, text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.bisika_lookup_platform_admin_login(text) FROM PUBLIC;--> statement-breakpoint
REVOKE ALL ON FUNCTION public.bisika_resolve_device_token(text) FROM PUBLIC;--> statement-breakpoint

GRANT EXECUTE ON FUNCTION public.bisika_resolve_auth_session(text) TO bisika_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.bisika_resolve_platform_session(text) TO bisika_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.bisika_lookup_login_user(text, text) TO bisika_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.bisika_lookup_platform_admin_login(text) TO bisika_app;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.bisika_resolve_device_token(text) TO bisika_app;