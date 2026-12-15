-- One transit location per site: where stock issued to the site by a stock transfer waits until it is received. The
-- transfer service creates it the first time a site is sent stock and relies on this index to never make a second.
--
-- Lives here, not in the Drizzle schema, because its predicate names the TRANSIT location role: an enum value added in
-- a migration can't be used in the same transaction, and the migrations of a deploy run in one. This file is replayed
-- by runMigrationsAndGrants after they commit.

CREATE UNIQUE INDEX IF NOT EXISTS uq_locations_site_transit
  ON commerce.locations (organization_id, site_id)
  WHERE location_role = 'TRANSIT';
