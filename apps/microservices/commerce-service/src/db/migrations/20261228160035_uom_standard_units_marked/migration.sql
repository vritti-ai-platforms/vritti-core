-- The old checks name columns the next migration drops; db/objects puts the new one back after the migrations
DROP TRIGGER IF EXISTS trg_uom_check_base ON commerce.uom;--> statement-breakpoint
DROP TRIGGER IF EXISTS trg_uom_dimensions_check_physical ON commerce.uom_measures;--> statement-breakpoint
UPDATE commerce.uom SET decimals = 3 WHERE allow_decimal;--> statement-breakpoint
-- A group of weight or volume that counts in kilograms or litres is the standard one
UPDATE commerce.uom_measures measure
SET standard_code = standard.code
FROM (VALUES ('WEIGHT', 'weight', ARRAY['kg']), ('VOLUME', 'volume', ARRAY['l', 'ltr'])) AS standard (code, name, symbols)
WHERE measure.is_physical
  AND lower(measure.name) = standard.name
  AND EXISTS (
    SELECT 1 FROM commerce.uom main
    WHERE main.measure_id = measure.id AND main.base_unit_id IS NULL AND lower(main.symbol) = ANY (standard.symbols)
  );--> statement-breakpoint
-- Its units of the standard size are the standard ones, under the name and symbol they have
UPDATE commerce.uom unit
SET is_standard = true, un_code = standard.un_code
FROM commerce.uom_measures measure,
  (VALUES
    ('WEIGHT', 'KGM', ARRAY['kg'], 1, 1),
    ('WEIGHT', 'GRM', ARRAY['g', 'gm'], 1, 1000),
    ('WEIGHT', 'MGM', ARRAY['mg'], 1, 1000000),
    ('WEIGHT', 'TNE', ARRAY['t'], 1000, 1),
    ('VOLUME', 'LTR', ARRAY['l', 'ltr'], 1, 1),
    ('VOLUME', 'MLT', ARRAY['ml'], 1, 1000)
  ) AS standard (measure_code, un_code, symbols, base_uom_qty, uom_qty)
WHERE measure.id = unit.measure_id
  AND measure.standard_code = standard.measure_code
  AND lower(unit.symbol) = ANY (standard.symbols)
  AND unit.base_uom_qty = standard.base_uom_qty
  AND unit.uom_qty = standard.uom_qty;--> statement-breakpoint
-- Units of a group that measures nothing are packing units, which belong to no measure
UPDATE commerce.uom unit
SET measure_id = NULL
FROM commerce.uom_measures measure
WHERE measure.id = unit.measure_id AND NOT measure.is_physical;--> statement-breakpoint
DELETE FROM commerce.uom_measures measure
WHERE NOT measure.is_physical
  AND NOT EXISTS (SELECT 1 FROM commerce.properties property WHERE property.measure_id = measure.id);
