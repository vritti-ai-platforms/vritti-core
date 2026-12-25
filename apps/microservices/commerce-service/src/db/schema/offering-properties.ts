import { type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { categories } from './categories';
import { categoryProperties } from './category-properties';
import { commerceSchema } from './commerce-schema';
import { offeringVariants } from './offering-variants';
import { offerings } from './offerings';
import { properties, propertyValues } from './properties';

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
    valueId: uuid('value_id').references(() => propertyValues.id, { onDelete: 'restrict' }),
    textValue: text('text_value'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_offering_property_values_offering_value').on(table.offeringId, table.valueId),
    uniqueIndex('uq_offering_property_values_offering_text')
      .on(table.offeringId, table.propertyId)
      .where(sql`${table.textValue} is not null`),
    check('offering_property_values_kind_chk', sql`num_nonnulls(${table.valueId}, ${table.textValue}) = 1`),
    index('idx_offering_property_values_offering').on(table.offeringId, table.propertyId),
    index('idx_offering_property_values_property').on(table.propertyId),
    index('idx_offering_property_values_value').on(table.valueId),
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
    valueId: uuid('value_id').references(() => propertyValues.id, { onDelete: 'restrict' }),
    textValue: text('text_value'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_offering_variant_property_values_variant_value').on(table.variantId, table.valueId),
    uniqueIndex('uq_offering_variant_property_values_variant_text')
      .on(table.variantId, table.propertyId)
      .where(sql`${table.textValue} is not null`),
    check('offering_variant_property_values_kind_chk', sql`num_nonnulls(${table.valueId}, ${table.textValue}) = 1`),
    index('idx_offering_variant_property_values_variant').on(table.variantId, table.propertyId),
    index('idx_offering_variant_property_values_property').on(table.propertyId),
    index('idx_offering_variant_property_values_value').on(table.valueId),
    orgIsolationPolicy(),
  ],
);

export type OfferingVariantPropertyValue = typeof offeringVariantPropertyValues.$inferSelect;
export type NewOfferingVariantPropertyValue = typeof offeringVariantPropertyValues.$inferInsert;

// Renders the values a variant is made from as the cached dimensions column holds them, correlated to the variant
export function variantOptionsFacetSql(): SQL {
  return sql`(
    select coalesce(
      jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'values', f.values) order by f.sort_order, f.label),
      '[]'::jsonb
    )
    from (
      select ${properties.code} as code,
             ${properties.name} as label,
             ${offeringProperties.sortOrder} as sort_order,
             jsonb_agg(
               jsonb_build_object('code', ${propertyValues.code}, 'value', ${propertyValues.value})
               order by ${propertyValues.sortOrder}, ${propertyValues.value}
             ) as values
      from ${offeringVariantPropertyValues}
      join ${offeringProperties}
        on ${offeringProperties.offeringId} = ${offeringVariants.offeringId}
       and ${offeringProperties.propertyId} = ${offeringVariantPropertyValues.propertyId}
       and ${offeringProperties.isVariant}
      join ${properties} on ${properties.id} = ${offeringVariantPropertyValues.propertyId}
      join ${propertyValues} on ${propertyValues.id} = ${offeringVariantPropertyValues.valueId}
      where ${offeringVariantPropertyValues.variantId} = ${offeringVariants.id}
      group by ${properties.id}, ${properties.code}, ${properties.name}, ${offeringProperties.sortOrder}
    ) f
  )`;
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

// Renders the describing properties of a variant as the cached attributes column holds them: the variant's own value
// of each property the offering has, or the offering's where the variant has none, correlated to the variant
export function detailPropertiesFacetSql(): SQL {
  return sql`(
    select coalesce(
      jsonb_agg(jsonb_build_object('code', f.code, 'label', f.label, 'values', f.values) order by f.sort_order, f.label),
      '[]'::jsonb
    )
    from (
      select ${properties.code} as code,
             ${properties.name} as label,
             ${properties.sortOrder} as sort_order,
             jsonb_agg(
               jsonb_build_object(
                 'code', coalesce(${propertyValues.code}, ${properties.code}),
                 'value', coalesce(${propertyValues.value}, held.text_value)
               )
               order by ${propertyValues.sortOrder}, ${propertyValues.baseNumberValue}, ${propertyValues.value}
             ) as values
      from (
        select both_levels.property_id,
               both_levels.value_id,
               both_levels.text_value,
               rank() over (partition by both_levels.property_id order by both_levels.level desc) as pick
        from (
          select ${offeringVariantPropertyValues.propertyId} as property_id,
                 ${offeringVariantPropertyValues.valueId} as value_id,
                 ${offeringVariantPropertyValues.textValue} as text_value,
                 1 as level
          from ${offeringVariantPropertyValues}
          where ${offeringVariantPropertyValues.variantId} = ${offeringVariants.id}
          union all
          select ${offeringPropertyValues.propertyId},
                 ${offeringPropertyValues.valueId},
                 ${offeringPropertyValues.textValue},
                 0
          from ${offeringPropertyValues}
          where ${offeringPropertyValues.offeringId} = ${offeringVariants.offeringId}
        ) both_levels
      ) held
      join ${properties} on ${properties.id} = held.property_id
      left join ${propertyValues} on ${propertyValues.id} = held.value_id
      left join ${offeringProperties}
        on ${offeringProperties.offeringId} = ${offeringVariants.offeringId}
       and ${offeringProperties.propertyId} = ${properties.id}
      where held.pick = 1
        and ${offeringProperties.isVariant} is not true
        and (${offeringProperties.id} is not null or ${reachesThroughCategory()})
      group by ${properties.id}, ${properties.code}, ${properties.name}, ${properties.sortOrder}
    ) f
  )`;
}
