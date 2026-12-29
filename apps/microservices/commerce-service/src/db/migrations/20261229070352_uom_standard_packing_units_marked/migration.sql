-- Packing units an organization had before the standard list are the standard ones, under the name and symbol they have:
-- those with the name of a listed one, or its symbol when their name is not in the list
WITH standard (un_code, name, symbol) AS (
  VALUES
    ('H87', 'piece', 'pc'),
    ('EA', 'each', 'ea'),
    ('C62', 'unit', 'unit'),
    ('SET', 'set', 'set'),
    ('KT', 'kit', 'kit'),
    ('LO', 'lot', 'lot'),
    ('U2', 'tablet', 'tab'),
    ('XAV', 'capsule', 'cap'),
    ('SR', 'strip', 'strip'),
    ('XSH', 'sachet', 'sachet'),
    ('XVI', 'vial', 'vial'),
    ('XAM', 'ampoule', 'amp'),
    ('XTU', 'tube', 'tube'),
    ('XJR', 'jar', 'jar'),
    ('XBO', 'bottle', 'btl'),
    ('XCX', 'can', 'can'),
    ('XCI', 'canister', 'canister'),
    ('XBX', 'box', 'box'),
    ('XPK', 'pack', 'pack'),
    ('XBG', 'bag', 'bag'),
    ('XSA', 'sack', 'sack'),
    ('XCT', 'carton', 'carton'),
    ('XCS', 'case', 'case'),
    ('XCR', 'crate', 'crate'),
    ('XPU', 'tray', 'tray'),
    ('XBE', 'bundle', 'bundle'),
    ('XBL', 'bale', 'bale'),
    ('XRO', 'roll', 'roll'),
    ('XST', 'sheet', 'sheet'),
    ('RM', 'ream', 'ream'),
    ('XDR', 'drum', 'drum'),
    ('XBA', 'barrel', 'barrel'),
    ('XPX', 'pallet', 'pallet'),
    ('E22', 'twenty-foot container', 'teu'),
    ('IE', 'person', 'person'),
    ('ACT', 'activity', 'activity'),
    ('E51', 'job', 'job'),
    ('E49', 'working day', 'work day'),
    ('HEA', 'head', 'head')
), matched AS (
  SELECT DISTINCT ON (unit.organization_id, standard.un_code) unit.id, standard.un_code
  FROM commerce.uom unit
  JOIN standard ON lower(unit.name) = standard.name
    OR (lower(unit.symbol) = standard.symbol AND NOT EXISTS (SELECT 1 FROM standard named WHERE named.name = lower(unit.name)))
  WHERE unit.measure_id IS NULL
    AND unit.base_unit_id IS NULL
    AND NOT unit.is_standard
    AND NOT EXISTS (
      SELECT 1 FROM commerce.uom other
      WHERE other.organization_id = unit.organization_id AND other.is_standard AND other.un_code = standard.un_code
    )
  ORDER BY unit.organization_id, standard.un_code, (lower(unit.name) = standard.name) DESC, unit.created_at, unit.id
)
UPDATE commerce.uom unit
SET is_standard = true, un_code = matched.un_code
FROM matched
WHERE unit.id = matched.id;
