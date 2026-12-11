-- Whether any row of another table points at a row, through every single-column foreign key onto its table.
--
-- Runs as its owner, past row-level security: a purchasing org reads only its own prices, sourcing rules and purchasing
-- data, yet the organization's supplier items and MRPs they point at are shared, so a check made under its policies would
-- miss what other workspaces hold. Only whether a reference exists comes back, never the rows. `ignored` names tables
-- whose references don't count, such as the records that point at a row in order to remove it later.
--
-- Replayed in filename order on every deploy by runMigrationsAndGrants.

CREATE OR REPLACE FUNCTION commerce.row_is_referenced(target regclass, row_id uuid, ignored regclass[] DEFAULT '{}')
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  fk record;
  found boolean;
BEGIN
  FOR fk IN
    SELECT c.conrelid::regclass AS referencing, a.attname AS column_name
    FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
    WHERE c.contype = 'f'
      AND c.confrelid = target
      AND cardinality(c.conkey) = 1
      AND NOT (c.conrelid = ANY (ignored))
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT 1 FROM %s WHERE %I = $1)', fk.referencing, fk.column_name)
      INTO found
      USING row_id;
    IF found THEN
      RETURN true;
    END IF;
  END LOOP;
  RETURN false;
END
$$;
