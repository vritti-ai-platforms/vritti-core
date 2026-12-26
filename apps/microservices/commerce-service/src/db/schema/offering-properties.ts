import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  decimal,
  index,
  integer,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import _ from '@vritti/api-sdk/lodash';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { categories } from './categories';
import { categoryProperties } from './category-properties';
import { commerceSchema } from './commerce-schema';
import { PropertyTypeValues } from './enums';
import { offeringVariants } from './offering-variants';
import { offerings } from './offerings';
import { properties, propertyValues } from './properties';
import { uom } from './uom';

export const offeringProperties = commerceSchema.table(
  'offering_properties',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    offeringId: uuid('offering_id')
      .notNull()
      .references(() => offerings.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    isVariant: boolean('is_variant').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_offering_properties_offering_property').on(table.offeringId, table.propertyId),
    index('idx_offering_properties_offering').on(table.offeringId, table.sortOrder),
    index('idx_offering_properties_property').on(table.propertyId),
    orgIsolationPolicy(),
  ],
);

export type OfferingProperty = typeof offeringProperties.$inferSelect;
export type NewOfferingProperty = typeof offeringProperties.$inferInsert;

// What an offering or a variant holds for a property: a pointer to a value list entry, or the value itself
function heldValueColumns() {
  return {
    valueId: uuid('value_id').references(() => propertyValues.id, { onDelete: 'restrict' }),
    textValue: text('text_value'),
    numberValue: decimal('number_value', { precision: 18, scale: 6 }),
    uomId: uuid('uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    baseNumberValue: decimal('base_number_value', { precision: 28, scale: 6 }),
    booleanValue: boolean('boolean_value'),
    dateValue: date('date_value'),
  };
}

interface HeldValueTable {
  valueId: AnyPgColumn;
  textValue: AnyPgColumn;
  numberValue: AnyPgColumn;
  uomId: AnyPgColumn;
  baseNumberValue: AnyPgColumn;
  booleanValue: AnyPgColumn;
  dateValue: AnyPgColumn;
}

// A held row is exactly one kind of value, and a number carries its size in the base unit
function heldValueChecks(name: string, table: HeldValueTable) {
  return [
    check(
      `${name}_kind_chk`,
      sql`num_nonnulls(${table.valueId}, ${table.textValue}, ${table.numberValue}, ${table.booleanValue}, ${table.dateValue}) = 1`,
    ),
    check(
      `${name}_number_chk`,
      sql`(${table.numberValue} is null) = (${table.baseNumberValue} is null) and (${table.uomId} is null or ${table.numberValue} is not null)`,
    ),
  ];
}

export const offeringPropertyValues = commerceSchema.table(
  'offering_property_values',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    offeringId: uuid('offering_id')
      .notNull()
      .references(() => offerings.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    ...heldValueColumns(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_offering_property_values_offering_value').on(table.offeringId, table.valueId),
    uniqueIndex('uq_offering_property_values_offering_text')
      .on(table.offeringId, table.propertyId)
      .where(sql`${table.textValue} is not null`),
    uniqueIndex('uq_offering_property_values_offering_number_uom')
      .on(table.offeringId, table.propertyId, table.numberValue, table.uomId)
      .where(sql`${table.uomId} is not null`),
    uniqueIndex('uq_offering_property_values_offering_number')
      .on(table.offeringId, table.propertyId, table.numberValue)
      .where(sql`${table.numberValue} is not null and ${table.uomId} is null`),
    uniqueIndex('uq_offering_property_values_offering_boolean')
      .on(table.offeringId, table.propertyId, table.booleanValue)
      .where(sql`${table.booleanValue} is not null`),
    uniqueIndex('uq_offering_property_values_offering_date')
      .on(table.offeringId, table.propertyId, table.dateValue)
      .where(sql`${table.dateValue} is not null`),
    ...heldValueChecks('offering_property_values', table),
    index('idx_offering_property_values_offering').on(table.offeringId, table.propertyId),
    index('idx_offering_property_values_property').on(table.propertyId),
    index('idx_offering_property_values_value').on(table.valueId),
    index('idx_offering_property_values_uom').on(table.uomId),
    orgIsolationPolicy(),
  ],
);

export type OfferingPropertyValue = typeof offeringPropertyValues.$inferSelect;
export type NewOfferingPropertyValue = typeof offeringPropertyValues.$inferInsert;

export const offeringVariantPropertyValues = commerceSchema.table(
  'offering_variant_property_values',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => offeringVariants.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    ...heldValueColumns(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_offering_variant_property_values_variant_value').on(table.variantId, table.valueId),
    uniqueIndex('uq_offering_variant_property_values_variant_text')
      .on(table.variantId, table.propertyId)
      .where(sql`${table.textValue} is not null`),
    uniqueIndex('uq_offering_variant_property_values_variant_number')
      .on(table.variantId, table.propertyId)
      .where(sql`${table.numberValue} is not null`),
    uniqueIndex('uq_offering_variant_property_values_variant_boolean')
      .on(table.variantId, table.propertyId)
      .where(sql`${table.booleanValue} is not null`),
    uniqueIndex('uq_offering_variant_property_values_variant_date')
      .on(table.variantId, table.propertyId)
      .where(sql`${table.dateValue} is not null`),
    ...heldValueChecks('offering_variant_property_values', table),
    index('idx_offering_variant_property_values_variant').on(table.variantId, table.propertyId),
    index('idx_offering_variant_property_values_property').on(table.propertyId),
    index('idx_offering_variant_property_values_value').on(table.valueId),
    index('idx_offering_variant_property_values_uom').on(table.uomId),
    orgIsolationPolicy(),
  ],
);

export type OfferingVariantPropertyValue = typeof offeringVariantPropertyValues.$inferSelect;
export type NewOfferingVariantPropertyValue = typeof offeringVariantPropertyValues.$inferInsert;

// The value an offering or a variant holds for a property, as code passes it around
export type HeldPropertyValue =
  | { type: typeof PropertyTypeValues.VALUE_LIST; valueId: string }
  | { type: typeof PropertyTypeValues.TEXT; text: string }
  | { type: typeof PropertyTypeValues.NUMBER; number: string; uomId: string | null; baseNumber: string }
  | { type: typeof PropertyTypeValues.BOOLEAN; boolean: boolean }
  | { type: typeof PropertyTypeValues.DATE; date: string };

// The columns a held value fills on its row
export function heldValueRow(value: HeldPropertyValue) {
  switch (value.type) {
    case PropertyTypeValues.VALUE_LIST:
      return { valueId: value.valueId };
    case PropertyTypeValues.TEXT:
      return { textValue: value.text };
    case PropertyTypeValues.NUMBER:
      return { numberValue: value.number, uomId: value.uomId, baseNumberValue: value.baseNumber };
    case PropertyTypeValues.BOOLEAN:
      return { booleanValue: value.boolean };
    case PropertyTypeValues.DATE:
      return { dateValue: value.date };
  }
}

// What tells two held values of one property apart: the list entry, the number with its unit, the date or the boolean
export function heldValueKey(value: HeldPropertyValue): string {
  switch (value.type) {
    case PropertyTypeValues.VALUE_LIST:
      return value.valueId;
    case PropertyTypeValues.TEXT:
      return 'text';
    case PropertyTypeValues.NUMBER:
      return `n:${value.number}:${value.uomId === null ? '' : value.uomId}`;
    case PropertyTypeValues.BOOLEAN:
      return `b:${value.boolean}`;
    case PropertyTypeValues.DATE:
      return `d:${value.date}`;
  }
}

// A held row as a read returns it, with the number free of trailing zeros
export interface HeldValueRow {
  valueId: string | null;
  textValue: string | null;
  numberValue: string | null;
  uomId: string | null;
  baseNumberValue: string | null;
  booleanValue: boolean | null;
  dateValue: string | null;
}

// Reads a held row back into the value it stores
export function heldValueOf(row: HeldValueRow): HeldPropertyValue {
  if (row.valueId !== null) return { type: PropertyTypeValues.VALUE_LIST, valueId: row.valueId };
  if (row.numberValue !== null && row.baseNumberValue !== null) {
    return {
      type: PropertyTypeValues.NUMBER,
      number: row.numberValue,
      uomId: row.uomId,
      baseNumber: row.baseNumberValue,
    };
  }
  if (row.booleanValue !== null) return { type: PropertyTypeValues.BOOLEAN, boolean: row.booleanValue };
  if (row.dateValue !== null) return { type: PropertyTypeValues.DATE, date: row.dateValue };
  if (row.textValue !== null) return { type: PropertyTypeValues.TEXT, text: row.textValue };
  throw new Error('A held property value row holds nothing.');
}

// Selects a held row's value columns, numbers free of trailing zeros so they compare as typed
export function heldValueSelection(table: HeldValueTable) {
  return {
    valueId: sql<string | null>`${table.valueId}`,
    textValue: sql<string | null>`${table.textValue}`,
    numberValue: sql<string | null>`trim_scale(${table.numberValue})::text`,
    uomId: sql<string | null>`${table.uomId}`,
    baseNumberValue: sql<string | null>`trim_scale(${table.baseNumberValue})::text`,
    booleanValue: sql<boolean | null>`${table.booleanValue}`,
    dateValue: sql<string | null>`${table.dateValue}::text`,
  };
}

// Renders a held row's value as people read it; the query joins properties, and property_values and uom by left join
export function heldValueLabelSql(table: HeldValueTable): SQL<string> {
  return sql<string>`coalesce(
    ${propertyValues.value},
    ${table.textValue},
    trim_scale(${table.numberValue})::text || coalesce(' ' || ${uom.symbol}, ''),
    case ${table.booleanValue} when true then ${properties.trueLabel} when false then ${properties.falseLabel} end,
    ${table.dateValue}::text
  )`;
}

// The segment a held value adds to the code of a variant made from it: the list entry's code, the number with its
// unit's symbol (1.5 kg is 1-5kg), yes or no, or the date. Text makes no variants and has none
export function heldValueCodeSegment(
  row: HeldValueRow & { code: string | null; uomSymbol: string | null },
): string | null {
  if (row.code !== null) return row.code;
  if (row.numberValue !== null) {
    const figure = row.numberValue.startsWith('-') ? `minus-${row.numberValue.slice(1)}` : row.numberValue;
    return `${_.kebabCase(figure)}${row.uomSymbol === null ? '' : _.kebabCase(row.uomSymbol)}`;
  }
  if (row.booleanValue !== null) return row.booleanValue ? 'yes' : 'no';
  return row.dateValue;
}

// Renders whether two held rows of one property store the same value
export function sameHeldValueSql(a: HeldValueTable, b: HeldValueTable): SQL {
  return sql`(${a.valueId} is not distinct from ${b.valueId}
    and ${a.numberValue} is not distinct from ${b.numberValue}
    and ${a.uomId} is not distinct from ${b.uomId}
    and ${a.booleanValue} is not distinct from ${b.booleanValue}
    and ${a.dateValue} is not distinct from ${b.dateValue}
    and ${a.textValue} is null and ${b.textValue} is null)`;
}

// Renders whether a property reaches the offering of the variant through its category or a category above it
function reachesThroughCategory(): SQL {
  return sql`exists (
    select 1
    from ${categoryProperties}
    join ${categories} on ${categories.id} = ${categoryProperties.categoryId}
    join ${offerings} on ${offerings.id} = ${offeringVariants.offeringId}
    join ${categories} as leaf on leaf.id = ${offerings.categoryId}
    where ${categoryProperties.propertyId} = ${properties.id}
      and ${categories.path} @> leaf.path
  )`;
}

// Renders the properties a variant shows, as its cached properties column holds them, correlated to the variant: the
// values it is made from, then for every other property its offering has, the variant's own value or the offering's
// where the variant has none. A list entry is read from the organization's list; every other value is the row's own
export function variantPropertiesSql(): SQL {
  return sql`(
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
      select ${properties.code} as code,
             ${properties.name} as name,
             ${properties.type} as type,
             coalesce(${offeringProperties.isVariant}, false) as is_variant,
             case when ${offeringProperties.isVariant} then ${offeringProperties.sortOrder} else ${properties.sortOrder} end as sort_order,
             jsonb_agg(
               jsonb_strip_nulls(jsonb_build_object(
                 'key', coalesce(
                   ${propertyValues.code},
                   trim_scale(held.base_number_value)::text,
                   held.boolean_value::text,
                   held.date_value::text,
                   ${properties.code}
                 ),
                 'label', coalesce(
                   ${propertyValues.value},
                   held.text_value,
                   trim_scale(held.number_value)::text || coalesce(' ' || ${uom.symbol}, ''),
                   case held.boolean_value when true then ${properties.trueLabel} when false then ${properties.falseLabel} end,
                   held.date_value::text
                 ),
                 'sortOrder', ${propertyValues.sortOrder},
                 'number', trim_scale(held.number_value)::text,
                 'baseNumber', trim_scale(held.base_number_value)::text,
                 'unit', case when ${uom.id} is not null
                   then jsonb_build_object('symbol', ${uom.symbol}, 'name', ${uom.name}) end,
                 'boolean', held.boolean_value,
                 'date', held.date_value
               ))
               order by ${propertyValues.sortOrder}, held.base_number_value, held.date_value, held.boolean_value desc
             ) as values
      from (
        select both_levels.*,
               rank() over (partition by both_levels.property_id order by both_levels.level desc) as pick
        from (
          select ${offeringVariantPropertyValues.propertyId} as property_id,
                 ${offeringVariantPropertyValues.valueId} as value_id,
                 ${offeringVariantPropertyValues.textValue} as text_value,
                 ${offeringVariantPropertyValues.numberValue} as number_value,
                 ${offeringVariantPropertyValues.uomId} as uom_id,
                 ${offeringVariantPropertyValues.baseNumberValue} as base_number_value,
                 ${offeringVariantPropertyValues.booleanValue} as boolean_value,
                 ${offeringVariantPropertyValues.dateValue} as date_value,
                 1 as level
          from ${offeringVariantPropertyValues}
          where ${offeringVariantPropertyValues.variantId} = ${offeringVariants.id}
          union all
          select ${offeringPropertyValues.propertyId},
                 ${offeringPropertyValues.valueId},
                 ${offeringPropertyValues.textValue},
                 ${offeringPropertyValues.numberValue},
                 ${offeringPropertyValues.uomId},
                 ${offeringPropertyValues.baseNumberValue},
                 ${offeringPropertyValues.booleanValue},
                 ${offeringPropertyValues.dateValue},
                 0
          from ${offeringPropertyValues}
          where ${offeringPropertyValues.offeringId} = ${offeringVariants.offeringId}
        ) both_levels
      ) held
      join ${properties} on ${properties.id} = held.property_id
      left join ${propertyValues} on ${propertyValues.id} = held.value_id
      left join ${uom} on ${uom.id} = held.uom_id
      left join ${offeringProperties}
        on ${offeringProperties.offeringId} = ${offeringVariants.offeringId}
       and ${offeringProperties.propertyId} = ${properties.id}
      where case when ${offeringProperties.isVariant} then held.level = 1 else held.pick = 1 end
        and (${offeringProperties.id} is not null or ${reachesThroughCategory()})
      group by ${properties.id}, ${offeringProperties.isVariant}, ${offeringProperties.sortOrder}
    ) f
  )`;
}
