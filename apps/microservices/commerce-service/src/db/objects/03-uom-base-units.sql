-- Keeps units and their bases consistent, whoever writes them:
--   * a derived unit's base is a base unit of the same dimension, never the unit itself;
--   * a unit that has derived units is a base unit, and they are in its dimension;
--   * a physical dimension (weight, volume, …) has at most one base unit, every other unit deriving from it.
--
-- The checks run when the transaction commits, on the units as they stand then, so a change made in several steps —
-- swapping which unit is a measure's base, joining a dimension's base units — passes through states that would fail on
-- their own. Each check locks its dimension's row, so two transactions cannot each leave a physical dimension a base unit.
-- The services refuse these with clear messages first; this is the backstop for any other writer.
--
-- Lives here because Drizzle Kit has no trigger API. Replayed in filename order on every deploy by
-- runMigrationsAndGrants, so a dropped trigger heals itself.

CREATE OR REPLACE FUNCTION commerce.check_uom_base() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  unit record;
  base_row record;
  physical boolean;
BEGIN
  SELECT u.id, u.symbol, u.dimension_id, u.base_unit_id INTO unit FROM commerce.uom u WHERE u.id = NEW.id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT d.is_physical INTO physical FROM commerce.uom_dimensions d WHERE d.id = unit.dimension_id FOR UPDATE;

  IF unit.base_unit_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM commerce.uom u WHERE u.base_unit_id = unit.id) THEN
      RAISE EXCEPTION 'Unit % has derived units, so it must be a base unit', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
    SELECT u.dimension_id, u.base_unit_id INTO base_row FROM commerce.uom u WHERE u.id = unit.base_unit_id;
    IF unit.base_unit_id = unit.id
       OR NOT FOUND
       OR base_row.dimension_id IS DISTINCT FROM unit.dimension_id
       OR base_row.base_unit_id IS NOT NULL THEN
      RAISE EXCEPTION 'The base of unit % must be a base unit of the same dimension', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    IF EXISTS (
      SELECT 1 FROM commerce.uom u WHERE u.base_unit_id = unit.id AND u.dimension_id <> unit.dimension_id
    ) THEN
      RAISE EXCEPTION 'Units derived from % must be in its dimension', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
    IF physical AND EXISTS (
      SELECT 1 FROM commerce.uom u
      WHERE u.dimension_id = unit.dimension_id AND u.base_unit_id IS NULL AND u.id <> unit.id
    ) THEN
      RAISE EXCEPTION 'A physical dimension has one base unit; unit % must derive from it', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_uom_check_base ON commerce.uom;
CREATE CONSTRAINT TRIGGER trg_uom_check_base
AFTER INSERT OR UPDATE OF base_unit_id, dimension_id ON commerce.uom
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_uom_base();

CREATE OR REPLACE FUNCTION commerce.check_uom_dimension_physical() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, commerce
AS $$
DECLARE
  dimension record;
BEGIN
  SELECT d.id, d.name, d.is_physical INTO dimension FROM commerce.uom_dimensions d WHERE d.id = NEW.id FOR UPDATE;
  IF FOUND AND dimension.is_physical AND (
    SELECT count(*) FROM commerce.uom u WHERE u.dimension_id = dimension.id AND u.base_unit_id IS NULL
  ) > 1 THEN
    RAISE EXCEPTION 'Dimension % has several base units; make all but one derive from it before marking it physical',
      dimension.name
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_uom_dimensions_check_physical ON commerce.uom_dimensions;
CREATE CONSTRAINT TRIGGER trg_uom_dimensions_check_physical
AFTER INSERT OR UPDATE OF is_physical ON commerce.uom_dimensions
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_uom_dimension_physical();
