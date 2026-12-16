-- Lists the organizations holding an open checkout whose payment window has closed, for the checkout expiry job.
--
-- The job runs outside any organization's context, where row-level security shows it no checkout at all. This function
-- runs as its owner, the migration role, so it reads past RLS — and hands back organization ids only. The job then
-- expires each organization's checkouts under that organization's own context.
--
-- Replayed in filename order on every deploy by runMigrationsAndGrants.

CREATE OR REPLACE FUNCTION commerce.organizations_with_expired_checkouts() RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
  SELECT DISTINCT c.organization_id
  FROM commerce.checkouts c
  WHERE c.status = 'OPEN' AND c.expires_at < now();
$$;

REVOKE EXECUTE ON FUNCTION commerce.organizations_with_expired_checkouts() FROM PUBLIC;
