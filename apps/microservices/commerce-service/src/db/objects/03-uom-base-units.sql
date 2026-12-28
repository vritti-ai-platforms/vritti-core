-- Keeps units and their bases consistent, whoever writes them:
--   * a derived unit's base is a base unit of the same measure, never the unit itself; units with no measure are packing
--     units, which derive only from another packing unit;
--   * a unit that has derived units is a base unit, and they are in its measure;
--   * a measure has at most one base unit, every other unit deriving from it. Packing units are each a base of their own
--     unless they derive from one.
--
-- The checks run when the transaction commits, on the units as they stand then, so a change made in several steps —
-- taking over a unit, turning a measure on with its main unit — passes through states that would fail on their own. Each
-- check locks its measure's row, so two transactions cannot each leave a measure a base unit.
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
BEGIN
  SELECT u.id, u.symbol, u.measure_id, u.base_unit_id INTO unit FROM commerce.uom u WHERE u.id = NEW.id;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  PERFORM 1 FROM commerce.uom_measures m WHERE m.id = unit.measure_id FOR UPDATE;

  IF unit.base_unit_id IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM commerce.uom u WHERE u.base_unit_id = unit.id) THEN
      RAISE EXCEPTION 'Unit % has derived units, so it must be a base unit', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
    SELECT u.measure_id, u.base_unit_id INTO base_row FROM commerce.uom u WHERE u.id = unit.base_unit_id;
    IF unit.base_unit_id = unit.id
       OR NOT FOUND
       OR base_row.measure_id IS DISTINCT FROM unit.measure_id
       OR base_row.base_unit_id IS NOT NULL THEN
      RAISE EXCEPTION 'The base of unit % must be a base unit of the same measure', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    IF EXISTS (
      SELECT 1 FROM commerce.uom u WHERE u.base_unit_id = unit.id AND u.measure_id IS DISTINCT FROM unit.measure_id
    ) THEN
      RAISE EXCEPTION 'Units derived from % must be in its measure', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
    IF unit.measure_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM commerce.uom u
      WHERE u.measure_id = unit.measure_id AND u.base_unit_id IS NULL AND u.id <> unit.id
    ) THEN
      RAISE EXCEPTION 'A measure has one base unit; unit % must derive from it', unit.symbol
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  RETURN NULL;
END
$$;

DROP TRIGGER IF EXISTS trg_uom_check_base ON commerce.uom;
CREATE CONSTRAINT TRIGGER trg_uom_check_base
AFTER INSERT OR UPDATE OF base_unit_id, measure_id ON commerce.uom
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW
EXECUTE FUNCTION commerce.check_uom_base();

DROP TRIGGER IF EXISTS trg_uom_dimensions_check_physical ON commerce.uom_measures;
DROP FUNCTION IF EXISTS commerce.check_uom_dimension_physical();
