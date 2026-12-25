-- Moves every offering's own dimensions and attributes, and the dimension and attribute templates, into the
-- organization's properties. One property per organization and code, one value per property and value code; offerings
-- and variants then point at them. Nothing is merged across different value codes.
CREATE TEMP TABLE old_property ON COMMIT DROP AS
SELECT 'D'::text AS kind, d.id AS old_id, d.organization_id, d.offering_id, d.code, d.name, d.sort_order
FROM commerce.offering_dimensions d
UNION ALL
SELECT 'A', a.id, a.organization_id, a.offering_id, a.code, a.name, a.sort_order
FROM commerce.offering_attributes a;
--> statement-breakpoint
CREATE TEMP TABLE old_template ON COMMIT DROP AS
SELECT 'D'::text AS kind, t.id AS old_id, t.organization_id, t.code, t.name
FROM commerce.dimension_templates t
UNION ALL
SELECT 'A', t.id, t.organization_id, t.code, t.name
FROM commerce.attribute_templates t;
--> statement-breakpoint
-- A property is one thing per organization: the same code cannot be a dimension here and an attribute there, and one
-- name cannot belong to two codes
DO $$
DECLARE
  clashes text;
BEGIN
  SELECT string_agg(DISTINCT format('%s (%s)', code, organization_id), ', ')
  INTO clashes
  FROM (
    SELECT organization_id, code FROM old_property
    UNION ALL
    SELECT organization_id, code FROM old_template
  ) every
  WHERE (
    SELECT count(DISTINCT kind)
    FROM (
      SELECT kind FROM old_property p WHERE p.organization_id = every.organization_id AND p.code = every.code
      UNION ALL
      SELECT kind FROM old_template t WHERE t.organization_id = every.organization_id AND t.code = every.code
    ) kinds
  ) > 1;
  IF clashes IS NOT NULL THEN
    RAISE EXCEPTION 'A code is both a dimension and an attribute in one organization: %', clashes;
  END IF;
END $$;
--> statement-breakpoint
-- The organization's properties: a code's most used name; dimensions first, each list in its most common order. An
-- attribute holds several values at once only where a variant already does
INSERT INTO commerce.properties (organization_id, code, name, type, is_multi_valued, is_active, sort_order)
SELECT
  defined.organization_id,
  defined.code,
  defined.name,
  'VALUE_LIST',
  defined.kind = 'A' AND EXISTS (
    SELECT 1
    FROM commerce.offering_variant_attribute_values held
    JOIN commerce.offering_attributes attribute ON attribute.id = held.attribute_id
    WHERE attribute.organization_id = defined.organization_id AND attribute.code = defined.code
    GROUP BY held.variant_id
    HAVING count(*) > 1
  ),
  true,
  row_number() OVER (
    PARTITION BY defined.organization_id
    ORDER BY defined.kind DESC, defined.sort_order, defined.code
  ) - 1
FROM (
  SELECT organization_id, code, min(kind) AS kind, mode() WITHIN GROUP (ORDER BY name) AS name, min(sort_order) AS sort_order
  FROM old_property
  GROUP BY organization_id, code
  UNION ALL
  SELECT t.organization_id, t.code, t.kind, t.name, 2147483647
  FROM old_template t
  WHERE NOT EXISTS (
    SELECT 1 FROM old_property p WHERE p.organization_id = t.organization_id AND p.code = t.code
  )
) defined;
--> statement-breakpoint
-- Every old value with the property it now belongs to and the code it keeps. Two spellings stood for a different
-- value under a shared code and get a code of their own
CREATE TEMP TABLE old_value ON COMMIT DROP AS
SELECT
  listed.old_value_id,
  listed.kind,
  owner.offering_id,
  property.id AS property_id,
  property.organization_id,
  COALESCE(split.new_code, listed.code) AS code,
  listed.value,
  listed.sort_order,
  listed.old_property_id
FROM (
  SELECT 'D'::text AS kind, v.id AS old_value_id, v.dimension_id AS old_property_id, v.code, v.value, v.sort_order
  FROM commerce.offering_dimension_values v
  UNION ALL
  SELECT 'A', v.id, v.attribute_id, v.code, v.value, v.sort_order
  FROM commerce.offering_attribute_values v
) listed
JOIN old_property owner ON owner.old_id = listed.old_property_id AND owner.kind = listed.kind
JOIN commerce.properties property ON property.organization_id = owner.organization_id AND property.code = owner.code
LEFT JOIN (
  VALUES ('size', '10kg', '>10KG', 'over-10kg'), ('size', '400g', '400G+', '400g-plus')
) AS split (property_code, value_code, spelling, new_code)
  ON split.property_code = property.code AND split.value_code = listed.code AND split.spelling = listed.value;
--> statement-breakpoint
-- One spelling per value: the one most offerings use; a tie goes to the agreed spelling, then to the first in byte
-- order. A value's place in its property's list is its average place on the offerings that had it
CREATE TEMP TABLE value_spelling ON COMMIT DROP AS
SELECT DISTINCT ON (counted.property_id, counted.code)
  counted.property_id,
  counted.organization_id,
  counted.code,
  counted.value,
  counted.sort_order,
  counted.spellings,
  counted.offerings = lead(counted.offerings) OVER ranked AND agreed.spelling IS NULL AS guessed
FROM (
  SELECT
    property_id,
    organization_id,
    code,
    value,
    count(DISTINCT old_property_id) AS offerings,
    avg(avg(sort_order)) OVER (PARTITION BY property_id, code) AS sort_order,
    count(*) OVER (PARTITION BY property_id, code) AS spellings
  FROM old_value
  GROUP BY property_id, organization_id, code, value
) counted
JOIN commerce.properties property ON property.id = counted.property_id
LEFT JOIN (
  VALUES
    ('size', '100mg', '100mg'), ('size', '10mm', '10mm'), ('size', '160g', '160g'), ('size', '200gm', '200gm'),
    ('size', '250mg', '250mg'), ('size', '250ml', '250ml'), ('size', '300gms', '300gms'), ('size', '30ml', '30ml'),
    ('size', '48g', '48g'), ('size', '500ml', '500ml'), ('size', '5-4mg', '5.4mg'), ('size', '5mg', '5mg'),
    ('size', '900ml', '900ml'), ('size', 'ball-toy', 'Ball Toy'), ('size', 'blue-colour', 'Blue Colour'),
    ('size', 'toy', 'Toy'), ('size', 'size-2', 'Size 2'), ('size', 'size-4', 'Size 4'),
    ('size', 'size-102', 'Size-102'), ('size', '150g-2inch', '150G(2Inch)'), ('size', 'size-m', 'SIZE ( M )')
) AS agreed (property_code, value_code, spelling)
  ON agreed.property_code = property.code AND agreed.value_code = counted.code AND agreed.spelling = counted.value
WINDOW ranked AS (
  PARTITION BY counted.property_id, counted.code
  ORDER BY counted.offerings DESC, (agreed.spelling IS NOT NULL) DESC, counted.value COLLATE "C"
)
ORDER BY counted.property_id, counted.code, counted.offerings DESC, (agreed.spelling IS NOT NULL) DESC, counted.value COLLATE "C";
--> statement-breakpoint
-- Two codes of one property may not end up with the same text: a property's values are unique by text too
DO $$
DECLARE
  clashes text;
BEGIN
  SELECT string_agg(format('%s: "%s" (%s)', property.code, clash.value, clash.codes), '; ')
  INTO clashes
  FROM (
    SELECT property_id, value, string_agg(code, ', ' ORDER BY code) AS codes
    FROM value_spelling
    GROUP BY property_id, value
    HAVING count(*) > 1
  ) clash
  JOIN commerce.properties property ON property.id = clash.property_id;
  IF clashes IS NOT NULL THEN
    RAISE EXCEPTION 'Different value codes share one spelling: %', clashes;
  END IF;
END $$;
--> statement-breakpoint
INSERT INTO commerce.property_values (organization_id, property_id, code, value, sort_order)
SELECT
  organization_id,
  property_id,
  code,
  value,
  row_number() OVER (PARTITION BY property_id ORDER BY sort_order, value COLLATE "C") - 1
FROM value_spelling;
--> statement-breakpoint
-- A template's values join its property's list where the property does not have that code or that text yet
INSERT INTO commerce.property_values (organization_id, property_id, code, value, sort_order)
SELECT
  property.organization_id,
  property.id,
  listed.code,
  listed.value,
  (SELECT count(*) FROM commerce.property_values existing WHERE existing.property_id = property.id)
    + row_number() OVER (PARTITION BY property.id ORDER BY listed.sort_order, listed.value COLLATE "C") - 1
FROM (
  SELECT 'D'::text AS kind, v.template_id, v.code, v.value, v.sort_order FROM commerce.dimension_template_values v
  UNION ALL
  SELECT 'A', v.template_id, v.code, v.value, v.sort_order FROM commerce.attribute_template_values v
) listed
JOIN old_template template ON template.old_id = listed.template_id AND template.kind = listed.kind
JOIN commerce.properties property
  ON property.organization_id = template.organization_id AND property.code = template.code
WHERE NOT EXISTS (
  SELECT 1
  FROM commerce.property_values existing
  WHERE existing.property_id = property.id AND (existing.code = listed.code OR existing.value = listed.value)
);
--> statement-breakpoint
-- Each offering keeps the properties it had: a dimension as a variant option in its old position, an attribute as a
-- property chosen on the offering
INSERT INTO commerce.offering_properties (organization_id, offering_id, property_id, is_variant, sort_order)
SELECT owner.organization_id, owner.offering_id, property.id, owner.kind = 'D', owner.sort_order
FROM old_property owner
JOIN commerce.properties property ON property.organization_id = owner.organization_id AND property.code = owner.code;
--> statement-breakpoint
-- The values a variant option comes in on an offering. An attribute's list on an offering only offered values to
-- its variants; what the variants held is moved below
INSERT INTO commerce.offering_property_values (organization_id, offering_id, property_id, value_id)
SELECT listed.organization_id, listed.offering_id, listed.property_id, value.id
FROM old_value listed
JOIN commerce.property_values value ON value.property_id = listed.property_id AND value.code = listed.code
WHERE listed.kind = 'D';
--> statement-breakpoint
INSERT INTO commerce.offering_variant_property_values (organization_id, variant_id, property_id, value_id)
SELECT held.organization_id, held.variant_id, listed.property_id, value.id
FROM commerce.offering_variant_values held
JOIN old_value listed ON listed.old_value_id = held.value_id AND listed.kind = 'D'
JOIN commerce.property_values value ON value.property_id = listed.property_id AND value.code = listed.code;
--> statement-breakpoint
-- What each variant held for an attribute, as its set of values
CREATE TEMP TABLE variant_held ON COMMIT DROP AS
SELECT
  variant.offering_id,
  held.organization_id,
  held.variant_id,
  listed.property_id,
  array_agg(value.id ORDER BY value.id) AS value_ids
FROM commerce.offering_variant_attribute_values held
JOIN commerce.offering_variants variant ON variant.id = held.variant_id
JOIN old_value listed ON listed.old_value_id = held.value_id AND listed.kind = 'A'
JOIN commerce.property_values value ON value.property_id = listed.property_id AND value.code = listed.code
GROUP BY variant.offering_id, held.organization_id, held.variant_id, listed.property_id;
--> statement-breakpoint
-- Where every variant of an offering held the same values, the offering holds them once and its variants show them;
-- a variant keeps its own only where the variants of an offering differed
CREATE TEMP TABLE offering_held ON COMMIT DROP AS
SELECT held.offering_id, held.organization_id, held.property_id, min(held.value_ids) AS value_ids
FROM variant_held held
GROUP BY held.offering_id, held.organization_id, held.property_id
HAVING count(DISTINCT held.value_ids) = 1
  AND count(*) = (SELECT count(*) FROM commerce.offering_variants variant WHERE variant.offering_id = held.offering_id);
--> statement-breakpoint
INSERT INTO commerce.offering_property_values (organization_id, offering_id, property_id, value_id)
SELECT held.organization_id, held.offering_id, held.property_id, unnest(held.value_ids)
FROM offering_held held;
--> statement-breakpoint
INSERT INTO commerce.offering_variant_property_values (organization_id, variant_id, property_id, value_id)
SELECT held.organization_id, held.variant_id, held.property_id, unnest(held.value_ids)
FROM variant_held held
WHERE NOT EXISTS (
  SELECT 1
  FROM offering_held lifted
  WHERE lifted.offering_id = held.offering_id AND lifted.property_id = held.property_id
);
--> statement-breakpoint
-- Every old link must have landed, or nothing is kept
DO $$
DECLARE
  old_count bigint;
  new_count bigint;
BEGIN
  SELECT count(*) INTO old_count FROM commerce.offering_variant_values;
  SELECT count(*)
  INTO new_count
  FROM commerce.offering_variant_property_values held
  JOIN commerce.offering_variants variant ON variant.id = held.variant_id
  JOIN commerce.offering_properties option
    ON option.offering_id = variant.offering_id AND option.property_id = held.property_id AND option.is_variant;
  IF old_count <> new_count THEN
    RAISE EXCEPTION 'Variant option values moved: % of %', new_count, old_count;
  END IF;

  SELECT count(*) INTO old_count FROM commerce.offering_variant_attribute_values;
  SELECT (SELECT COALESCE(sum(cardinality(value_ids)), 0) FROM variant_held) INTO new_count;
  IF old_count <> new_count THEN
    RAISE EXCEPTION 'Variant attribute values moved: % of %', new_count, old_count;
  END IF;

  SELECT (SELECT count(*) FROM commerce.offering_dimensions) + (SELECT count(*) FROM commerce.offering_attributes)
  INTO old_count;
  SELECT count(*) INTO new_count FROM commerce.offering_properties;
  IF old_count <> new_count THEN
    RAISE EXCEPTION 'Offering properties moved: % of %', new_count, old_count;
  END IF;

  SELECT count(*) INTO old_count FROM commerce.offering_dimension_values;
  SELECT count(*)
  INTO new_count
  FROM commerce.offering_property_values held
  JOIN commerce.offering_properties option
    ON option.offering_id = held.offering_id AND option.property_id = held.property_id AND option.is_variant;
  IF old_count <> new_count THEN
    RAISE EXCEPTION 'Offering variant option values moved: % of %', new_count, old_count;
  END IF;
END $$;
--> statement-breakpoint
-- A variant's combination key is the sorted ids of the values it is made from, so it follows the values' new ids
UPDATE commerce.offering_variants variant
SET combination_key = made_from.key
FROM (
  SELECT held.variant_id, string_agg(held.value_id::text, '|' ORDER BY held.value_id::text COLLATE "C") AS key
  FROM commerce.offering_variant_property_values held
  JOIN commerce.offering_variants owner ON owner.id = held.variant_id
  JOIN commerce.offering_properties option
    ON option.offering_id = owner.offering_id AND option.property_id = held.property_id AND option.is_variant
  GROUP BY held.variant_id
) made_from
WHERE made_from.variant_id = variant.id;
--> statement-breakpoint
-- The cached facets are rebuilt from the properties, so a unified spelling reaches every variant showing it
UPDATE commerce.offering_variants
SET dimensions = (
    select coalesce(
      jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'values', f.values) order by f.sort_order, f.label),
      '[]'::jsonb
    )
    from (
      select "commerce"."properties"."code" as code,
             "commerce"."properties"."name" as label,
             "commerce"."offering_properties"."sort_order" as sort_order,
             jsonb_agg(
               jsonb_build_object('code', "commerce"."property_values"."code", 'value', "commerce"."property_values"."value")
               order by "commerce"."property_values"."sort_order", "commerce"."property_values"."value"
             ) as values
      from "commerce"."offering_variant_property_values"
      join "commerce"."offering_properties"
        on "commerce"."offering_properties"."offering_id" = "commerce"."offering_variants"."offering_id"
       and "commerce"."offering_properties"."property_id" = "commerce"."offering_variant_property_values"."property_id"
       and "commerce"."offering_properties"."is_variant"
      join "commerce"."properties" on "commerce"."properties"."id" = "commerce"."offering_variant_property_values"."property_id"
      join "commerce"."property_values" on "commerce"."property_values"."id" = "commerce"."offering_variant_property_values"."value_id"
      where "commerce"."offering_variant_property_values"."variant_id" = "commerce"."offering_variants"."id"
      group by "commerce"."properties"."id", "commerce"."properties"."code", "commerce"."properties"."name", "commerce"."offering_properties"."sort_order"
    ) f
  ),
    attributes = (
    select coalesce(
      jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'values', f.values) order by f.sort_order, f.label),
      '[]'::jsonb
    )
    from (
      select "commerce"."properties"."code" as code,
             "commerce"."properties"."name" as label,
             "commerce"."properties"."sort_order" as sort_order,
             jsonb_agg(
               jsonb_build_object(
                 'code', coalesce("commerce"."property_values"."code", "commerce"."properties"."code"),
                 'value', coalesce("commerce"."property_values"."value", held.text_value)
               )
               order by "commerce"."property_values"."sort_order", "commerce"."property_values"."base_number_value", "commerce"."property_values"."value"
             ) as values
      from (
        select both_levels.property_id,
               both_levels.value_id,
               both_levels.text_value,
               rank() over (partition by both_levels.property_id order by both_levels.level desc) as pick
        from (
          select "commerce"."offering_variant_property_values"."property_id" as property_id,
                 "commerce"."offering_variant_property_values"."value_id" as value_id,
                 "commerce"."offering_variant_property_values"."text_value" as text_value,
                 1 as level
          from "commerce"."offering_variant_property_values"
          where "commerce"."offering_variant_property_values"."variant_id" = "commerce"."offering_variants"."id"
          union all
          select "commerce"."offering_property_values"."property_id",
                 "commerce"."offering_property_values"."value_id",
                 "commerce"."offering_property_values"."text_value",
                 0
          from "commerce"."offering_property_values"
          where "commerce"."offering_property_values"."offering_id" = "commerce"."offering_variants"."offering_id"
        ) both_levels
      ) held
      join "commerce"."properties" on "commerce"."properties"."id" = held.property_id
      left join "commerce"."property_values" on "commerce"."property_values"."id" = held.value_id
      left join "commerce"."offering_properties"
        on "commerce"."offering_properties"."offering_id" = "commerce"."offering_variants"."offering_id"
       and "commerce"."offering_properties"."property_id" = "commerce"."properties"."id"
      where held.pick = 1
        and "commerce"."offering_properties"."is_variant" is not true
        and ("commerce"."offering_properties"."id" is not null or exists (
    select 1
    from "commerce"."category_properties"
    join "commerce"."categories" on "commerce"."categories"."id" = "commerce"."category_properties"."category_id"
    join "commerce"."offerings" on "commerce"."offerings"."id" = "commerce"."offering_variants"."offering_id"
    join "commerce"."categories" as leaf on leaf.id = "commerce"."offerings"."category_id"
    where "commerce"."category_properties"."property_id" = "commerce"."properties"."id"
      and "commerce"."categories"."path" OPERATOR(commerce.@>) leaf.path
  ))
      group by "commerce"."properties"."id", "commerce"."properties"."code", "commerce"."properties"."name", "commerce"."properties"."sort_order"
    ) f
  )
WHERE EXISTS (
  SELECT 1 FROM commerce.offering_properties chosen WHERE chosen.offering_id = commerce.offering_variants.offering_id
);
--> statement-breakpoint
DO $$
DECLARE
  unified bigint;
  guessed text;
  unheld bigint;
BEGIN
  SELECT count(*) INTO unified FROM value_spelling WHERE spellings > 1;
  SELECT string_agg(format('%s / %s -> "%s"', property.code, picked.code, picked.value), '; ')
  INTO guessed
  FROM value_spelling picked
  JOIN commerce.properties property ON property.id = picked.property_id
  WHERE picked.guessed;
  SELECT count(*)
  INTO unheld
  FROM commerce.offering_attribute_values listed
  WHERE NOT EXISTS (
    SELECT 1 FROM commerce.offering_variant_attribute_values held WHERE held.value_id = listed.id
  );
  RAISE NOTICE 'Properties: % values had several spellings and now have one', unified;
  RAISE NOTICE 'Properties: ties settled by byte order, to review: %', COALESCE(guessed, 'none');
  RAISE NOTICE 'Properties: % attribute values listed on offerings but held by no variant were not carried over', unheld;
END $$;
