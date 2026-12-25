-- The tables holding rows that belong to one of the organization's sites, legal entities, purchasing or sales
-- organizations — workspaces core-server owns, named here by a column (`site_id`, `legal_entity_id`,
-- `purchasing_organization_id`, `sales_organization_id`, or
-- one ending in `_site_id` and so on, such as a transfer's `from_site_id`). Core asks before deleting one and refuses
-- while any table still holds it, so no commerce row is left pointing at a workspace that no longer exists.
--
-- Runs as its owner, past row-level security: a workspace's policies hide what other workspaces hold (a site doesn't see
-- another site's rows, the organization doesn't see a site's own catalogs), so a check made under them would miss rows.
-- It looks only within the organization the request is for, and only table names come back, never the rows.
--
-- Replayed in filename order on every deploy by runMigrationsAndGrants.

DROP FUNCTION IF EXISTS commerce.structure_references(text, uuid);

CREATE OR REPLACE FUNCTION commerce.structure_references(
  owner_column text,
  owner_id uuid,
  within_column text DEFAULT NULL,
  within_id uuid DEFAULT NULL
)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  org uuid := nullif(current_setting('app.org_id', true), '')::uuid;
  col record;
  found boolean;
  tables text[] := '{}';
BEGIN
  IF owner_column NOT IN ('site_id', 'legal_entity_id', 'purchasing_organization_id', 'sales_organization_id') THEN
    RAISE EXCEPTION 'structure_references: unknown owner column %', owner_column;
  END IF;
  IF within_column IS NOT NULL AND (within_column NOT IN ('legal_entity_id', 'purchasing_organization_id') OR within_id IS NULL) THEN
    RAISE EXCEPTION 'structure_references: unknown within column %', within_column;
  END IF;
  IF org IS NULL THEN
    RAISE EXCEPTION 'structure_references: no organization in the request';
  END IF;

  FOR col IN
    SELECT c.oid::regclass AS referencing, c.relname AS table_name, a.attname AS column_name
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'commerce'
      AND c.relkind IN ('r', 'p')
      AND NOT c.relispartition
      AND a.attnum > 0
      AND NOT a.attisdropped
      AND (a.attname = owner_column OR a.attname LIKE '%\_' || replace(owner_column, '_', '\_'))
      -- a legal entity's own party mirrors it rather than holding its records; removing the legal entity removes it
      AND NOT (c.relname = 'parties' AND a.attname = 'legal_entity_id')
      -- every structure-owned table carries the organization; one that doesn't isn't a workspace's
      AND EXISTS (
        SELECT 1 FROM pg_attribute o
        WHERE o.attrelid = c.oid AND o.attname = 'organization_id' AND o.attnum > 0 AND NOT o.attisdropped
      )
      AND (within_column IS NULL OR EXISTS (
        SELECT 1 FROM pg_attribute w
        WHERE w.attrelid = c.oid AND w.attname = within_column AND w.attnum > 0 AND NOT w.attisdropped
      ))
    ORDER BY c.relname
  LOOP
    IF col.table_name = ANY (tables) THEN
      CONTINUE;
    END IF;
    IF within_column IS NULL THEN
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE organization_id = $1 AND %I = $2)', col.referencing, col.column_name)
        INTO found
        USING org, owner_id;
    ELSE
      EXECUTE format(
        'SELECT EXISTS (SELECT 1 FROM %s WHERE organization_id = $1 AND %I = $2 AND %I = $3)',
        col.referencing, col.column_name, within_column
      )
        INTO found
        USING org, owner_id, within_id;
    END IF;
    IF found THEN
      tables := tables || col.table_name::text;
    END IF;
  END LOOP;
  RETURN tables;
END
$$;
