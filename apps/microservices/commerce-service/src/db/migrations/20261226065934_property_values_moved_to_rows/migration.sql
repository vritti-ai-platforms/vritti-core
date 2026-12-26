-- Every value but a value list's entry moves from the organization's list onto the offering or variant row that holds
-- it; a boolean property keeps its two labels itself.
UPDATE commerce.properties property
SET true_label = (
      SELECT value.value FROM commerce.property_values value
      WHERE value.property_id = property.id AND value.boolean_value IS TRUE
    ),
    false_label = (
      SELECT value.value FROM commerce.property_values value
      WHERE value.property_id = property.id AND value.boolean_value IS FALSE
    )
WHERE property.type = 'BOOLEAN';
--> statement-breakpoint
UPDATE commerce.offering_property_values held
SET value_id = NULL,
    number_value = value.number_value,
    uom_id = value.uom_id,
    base_number_value = value.base_number_value,
    boolean_value = value.boolean_value,
    date_value = value.date_value
FROM commerce.property_values value
WHERE value.id = held.value_id
  AND num_nonnulls(value.number_value, value.boolean_value, value.date_value) = 1;
--> statement-breakpoint
UPDATE commerce.offering_variant_property_values held
SET value_id = NULL,
    number_value = value.number_value,
    uom_id = value.uom_id,
    base_number_value = value.base_number_value,
    boolean_value = value.boolean_value,
    date_value = value.date_value
FROM commerce.property_values value
WHERE value.id = held.value_id
  AND num_nonnulls(value.number_value, value.boolean_value, value.date_value) = 1;
--> statement-breakpoint
DELETE FROM commerce.property_values value
WHERE num_nonnulls(value.number_value, value.boolean_value, value.date_value) = 1;
--> statement-breakpoint
-- Pack Size becomes a number measured in a unit group, wherever every one of its values reads as a figure with a unit
-- of one physical unit group of the organization ("250g", "1kg") and no variant is made from it yet. Its values become
-- the numbers it offers to pick from, the only ones it takes, and each offering keeps its own copy of the one it holds.
CREATE TEMP TABLE pack_size_value ON COMMIT DROP AS
SELECT
  value.id,
  value.organization_id,
  value.property_id,
  read.figure,
  unit.id AS uom_id,
  unit.base_uom_qty,
  unit.uom_qty,
  unit_group.id AS uom_dimension_id
FROM commerce.property_values value
JOIN commerce.properties property
  ON property.id = value.property_id AND property.code = 'pack-size' AND property.type = 'VALUE_LIST'
LEFT JOIN LATERAL (
  SELECT parts[1]::numeric AS figure, parts[2] AS symbol
  FROM regexp_match(value.value, '^\s*(\d+(?:\.\d+)?)\s*([^\d\s]\S*)\s*$') AS parts
) read ON true
LEFT JOIN commerce.uom unit
  ON unit.organization_id = value.organization_id AND lower(unit.symbol) = lower(read.symbol)
LEFT JOIN commerce.uom_dimensions unit_group ON unit_group.id = unit.dimension_id AND unit_group.is_physical;
--> statement-breakpoint
CREATE TEMP TABLE pack_size_property ON COMMIT DROP AS
SELECT read.property_id, min(read.uom_dimension_id::text)::uuid AS uom_dimension_id
FROM pack_size_value read
GROUP BY read.property_id
HAVING count(*) = count(read.uom_dimension_id)
  AND count(DISTINCT read.uom_dimension_id) = 1
  AND count(*) = count(DISTINCT (read.figure, read.uom_id))
  AND NOT EXISTS (
    SELECT 1
    FROM commerce.offering_variant_property_values held
    WHERE held.property_id = read.property_id
  );
--> statement-breakpoint
UPDATE commerce.properties property
SET type = 'NUMBER',
    uom_dimension_id = converted.uom_dimension_id,
    decimal_places = 3,
    is_multi_valued = false,
    allows_other_values = false
FROM pack_size_property converted
WHERE property.id = converted.property_id;
--> statement-breakpoint
INSERT INTO commerce.property_allowed_numbers (organization_id, property_id, number_value, uom_id, base_number_value)
SELECT read.organization_id, read.property_id, read.figure, read.uom_id, read.figure * read.base_uom_qty / read.uom_qty
FROM pack_size_value read
JOIN pack_size_property converted ON converted.property_id = read.property_id;
--> statement-breakpoint
UPDATE commerce.offering_property_values held
SET value_id = NULL,
    number_value = read.figure,
    uom_id = read.uom_id,
    base_number_value = read.figure * read.base_uom_qty / read.uom_qty
FROM pack_size_value read
JOIN pack_size_property converted ON converted.property_id = read.property_id
WHERE held.value_id = read.id;
--> statement-breakpoint
DELETE FROM commerce.property_values value
USING pack_size_value read
JOIN pack_size_property converted ON converted.property_id = read.property_id
WHERE value.id = read.id;
--> statement-breakpoint
-- A variant made from a value that now sits on its own row is told apart by that value: the property with the number
-- and its unit, the boolean or the date. A value list's entry still counts by its id, so those keys do not change.
UPDATE commerce.offering_variants variant
SET combination_key = keyed.combination_key
FROM (
  SELECT held.variant_id,
         string_agg(token.text, '|' ORDER BY token.text) AS combination_key,
         bool_or(held.value_id IS NULL) AS holds_own_value
  FROM commerce.offering_variant_property_values held
  JOIN commerce.offering_variants made ON made.id = held.variant_id
  JOIN commerce.offering_properties option
    ON option.offering_id = made.offering_id AND option.property_id = held.property_id AND option.is_variant
  CROSS JOIN LATERAL (
    SELECT coalesce(
      held.value_id::text,
      held.property_id::text || ':' || coalesce(
        'n:' || trim_scale(held.number_value)::text || ':' || coalesce(held.uom_id::text, ''),
        'b:' || held.boolean_value::text,
        'd:' || to_char(held.date_value, 'YYYY-MM-DD')
      )
    ) AS text
  ) token
  GROUP BY held.variant_id
) keyed
WHERE keyed.variant_id = variant.id AND keyed.holds_own_value;
--> statement-breakpoint
-- What each variant shows is cached in one column, each value with its type.
UPDATE commerce.offering_variants
SET properties = (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'code', f.code, 'name', f.name, 'type', f.type, 'isVariant', f.is_variant, 'sortOrder', f.sort_order,
          'values', f.values
        )
        order by f.is_variant desc, f.sort_order, f.name
      ),
      '[]'::jsonb
    )
    from (
      select "commerce"."properties"."code" as code,
             "commerce"."properties"."name" as name,
             "commerce"."properties"."type" as type,
             coalesce("commerce"."offering_properties"."is_variant", false) as is_variant,
             case when "commerce"."offering_properties"."is_variant" then "commerce"."offering_properties"."sort_order" else "commerce"."properties"."sort_order" end as sort_order,
             jsonb_agg(
               jsonb_strip_nulls(jsonb_build_object(
                 'key', coalesce(
                   "commerce"."property_values"."code",
                   trim_scale(held.base_number_value)::text,
                   held.boolean_value::text,
                   held.date_value::text,
                   "commerce"."properties"."code"
                 ),
                 'label', coalesce(
                   "commerce"."property_values"."value",
                   held.text_value,
                   trim_scale(held.number_value)::text || coalesce(' ' || "commerce"."uom"."symbol", ''),
                   case held.boolean_value when true then "commerce"."properties"."true_label" when false then "commerce"."properties"."false_label" end,
                   held.date_value::text
                 ),
                 'sortOrder', "commerce"."property_values"."sort_order",
                 'number', trim_scale(held.number_value)::text,
                 'baseNumber', trim_scale(held.base_number_value)::text,
                 'unit', case when "commerce"."uom"."id" is not null
                   then jsonb_build_object('symbol', "commerce"."uom"."symbol", 'name', "commerce"."uom"."name") end,
                 'boolean', held.boolean_value,
                 'date', held.date_value
               ))
               order by "commerce"."property_values"."sort_order", held.base_number_value, held.date_value, held.boolean_value desc
             ) as values
      from (
        select both_levels.*,
               rank() over (partition by both_levels.property_id order by both_levels.level desc) as pick
        from (
          select "commerce"."offering_variant_property_values"."property_id" as property_id,
                 "commerce"."offering_variant_property_values"."value_id" as value_id,
                 "commerce"."offering_variant_property_values"."text_value" as text_value,
                 "commerce"."offering_variant_property_values"."number_value" as number_value,
                 "commerce"."offering_variant_property_values"."uom_id" as uom_id,
                 "commerce"."offering_variant_property_values"."base_number_value" as base_number_value,
                 "commerce"."offering_variant_property_values"."boolean_value" as boolean_value,
                 "commerce"."offering_variant_property_values"."date_value" as date_value,
                 1 as level
          from "commerce"."offering_variant_property_values"
          where "commerce"."offering_variant_property_values"."variant_id" = "commerce"."offering_variants"."id"
          union all
          select "commerce"."offering_property_values"."property_id",
                 "commerce"."offering_property_values"."value_id",
                 "commerce"."offering_property_values"."text_value",
                 "commerce"."offering_property_values"."number_value",
                 "commerce"."offering_property_values"."uom_id",
                 "commerce"."offering_property_values"."base_number_value",
                 "commerce"."offering_property_values"."boolean_value",
                 "commerce"."offering_property_values"."date_value",
                 0
          from "commerce"."offering_property_values"
          where "commerce"."offering_property_values"."offering_id" = "commerce"."offering_variants"."offering_id"
        ) both_levels
      ) held
      join "commerce"."properties" on "commerce"."properties"."id" = held.property_id
      left join "commerce"."property_values" on "commerce"."property_values"."id" = held.value_id
      left join "commerce"."uom" on "commerce"."uom"."id" = held.uom_id
      left join "commerce"."offering_properties"
        on "commerce"."offering_properties"."offering_id" = "commerce"."offering_variants"."offering_id"
       and "commerce"."offering_properties"."property_id" = "commerce"."properties"."id"
      where case when "commerce"."offering_properties"."is_variant" then held.level = 1 else held.pick = 1 end
        and ("commerce"."offering_properties"."id" is not null or exists (
    select 1
    from "commerce"."category_properties"
    join "commerce"."categories" on "commerce"."categories"."id" = "commerce"."category_properties"."category_id"
    join "commerce"."offerings" on "commerce"."offerings"."id" = "commerce"."offering_variants"."offering_id"
    join "commerce"."categories" as leaf on leaf.id = "commerce"."offerings"."category_id"
    where "commerce"."category_properties"."property_id" = "commerce"."properties"."id"
      and "commerce"."categories"."path" OPERATOR(commerce.@>) leaf.path
  ))
      group by "commerce"."properties"."id", "commerce"."offering_properties"."is_variant", "commerce"."offering_properties"."sort_order"
    ) f
  );
