import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  date,
  decimal,
  index,
  integer,
  smallint,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { PropertyTypeValues, propertyTypeEnum } from './enums';
import { uom } from './uom';
import { uomDimensions } from './uom-dimensions';

export const MAX_PROPERTY_DECIMAL_PLACES = 6;

export const properties = commerceSchema.table(
  'properties',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    description: varchar('description', { length: 500 }),
    type: propertyTypeEnum('type').notNull(),
    uomDimensionId: uuid('uom_dimension_id').references(() => uomDimensions.id, { onDelete: 'restrict' }),
    decimalPlaces: smallint('decimal_places'),
    isMultiValued: boolean('is_multi_valued').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_properties_org_code').on(table.organizationId, table.code),
    unique('uq_properties_org_name').on(table.organizationId, table.name),
    codeCheck('properties_code_chk', table.code),
    check(
      'properties_unit_group_chk',
      sql`${table.uomDimensionId} is null or ${table.type} = ${sql.raw(`'${PropertyTypeValues.NUMBER}'`)}`,
    ),
    check(
      'properties_decimal_places_chk',
      sql`(${table.type} = ${sql.raw(`'${PropertyTypeValues.NUMBER}'`)}) = (${table.decimalPlaces} is not null) and (${table.decimalPlaces} is null or ${table.decimalPlaces} between 0 and ${sql.raw(String(MAX_PROPERTY_DECIMAL_PLACES))})`,
    ),
    check(
      'properties_multi_valued_chk',
      sql`not ${table.isMultiValued} or ${table.type} = ${sql.raw(`'${PropertyTypeValues.VALUE_LIST}'`)}`,
    ),
    index('idx_properties_org').on(table.organizationId, table.sortOrder),
    index('idx_properties_uom_dimension').on(table.uomDimensionId),
    orgIsolationPolicy(),
  ],
);

export type Property = typeof properties.$inferSelect;
export type NewProperty = typeof properties.$inferInsert;

export const propertyValues = commerceSchema.table(
  'property_values',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 50 }).notNull(),
    value: varchar('value', { length: 100 }).notNull(),
    numberValue: decimal('number_value', { precision: 18, scale: 6 }),
    uomId: uuid('uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    baseNumberValue: decimal('base_number_value', { precision: 28, scale: 6 }),
    booleanValue: boolean('boolean_value'),
    dateValue: date('date_value'),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_property_values_property_code').on(table.propertyId, table.code),
    unique('uq_property_values_property_value').on(table.propertyId, table.value),
    codeCheck('property_values_code_chk', table.code),
    check(
      'property_values_kind_chk',
      sql`num_nonnulls(${table.numberValue}, ${table.booleanValue}, ${table.dateValue}) <= 1`,
    ),
    check(
      'property_values_number_chk',
      sql`(${table.numberValue} is null) = (${table.baseNumberValue} is null) and (${table.uomId} is null or ${table.numberValue} is not null)`,
    ),
    uniqueIndex('uq_property_values_property_number_uom')
      .on(table.propertyId, table.numberValue, table.uomId)
      .where(sql`${table.uomId} is not null`),
    uniqueIndex('uq_property_values_property_number')
      .on(table.propertyId, table.numberValue)
      .where(sql`${table.numberValue} is not null and ${table.uomId} is null`),
    uniqueIndex('uq_property_values_property_boolean')
      .on(table.propertyId, table.booleanValue)
      .where(sql`${table.booleanValue} is not null`),
    uniqueIndex('uq_property_values_property_date')
      .on(table.propertyId, table.dateValue)
      .where(sql`${table.dateValue} is not null`),
    index('idx_property_values_property').on(table.propertyId, table.sortOrder),
    index('idx_property_values_base_number').on(table.propertyId, table.baseNumberValue),
    index('idx_property_values_uom').on(table.uomId),
    orgIsolationPolicy(),
  ],
);

export type PropertyValue = typeof propertyValues.$inferSelect;
export type NewPropertyValue = typeof propertyValues.$inferInsert;
