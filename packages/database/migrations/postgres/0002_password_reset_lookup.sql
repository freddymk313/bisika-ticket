-- Bisika Ticket V1.0 — Narrow SECURITY DEFINER lookup for unauthenticated password reset confirmation
-- Applied ONLY by the migration owner role (DATABASE_URL_UNPOOLED).
-- Do NOT apply automatically to production without explicit authorization.

CREATE OR REPLACE FUNCTION public.bisika_resolve_password_reset_token(p_token_hash text)
RETURNS TABLE (
  token_id uuid,
  organization_id uuid,
  user_id uuid,
  org_status public.organization_status,
  user_status public.user_status
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    prt.id,
    prt.organization_id,
    prt.user_id,
    o.status,
    u.status
  FROM public.password_reset_tokens prt
  INNER JOIN public.users u
    ON u.id = prt.user_id AND u.organization_id = prt.organization_id
  INNER JOIN public.organizations o
    ON o.id = prt.organization_id
  WHERE prt.token_hash = p_token_hash
    AND prt.used_at IS NULL
    AND prt.expires_at > now()
  LIMIT 1;
$$;--> statement-breakpoint

REVOKE ALL ON FUNCTION public.bisika_resolve_password_reset_token(text) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.bisika_resolve_password_reset_token(text) TO bisika_app;
