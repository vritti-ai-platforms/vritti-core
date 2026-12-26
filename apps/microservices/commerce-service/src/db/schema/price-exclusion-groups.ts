import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, codeCheck, index, integer, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { priceExclusionProcedureEnum } from './enums';
import { priceElements } from './price-elements';
import { pricingSchemes } from './pricing-schemes';

export const priceExclusionGroups = commerceSchema.table(
  'price_exclusion_groups',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_price_exclusion_groups_org_code').on(table.organizationId, table.code),
    unique('uq_price_exclusion_groups_org_name').on(table.organizationId, table.name),
    codeCheck('price_exclusion_groups_code_chk', table.code),
    orgIsolationPolicy(),
  ],
);

export const priceExclusionGroupElements = commerceSchema.table(
  'price_exclusion_group_elements',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    priceExclusionGroupId: uuid('price_exclusion_group_id')
      .notNull()
      .references(() => priceExclusionGroups.id, { onDelete: 'cascade' }),
    priceElementId: uuid('price_element_id')
      .notNull()
      .references(() => priceElements.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_price_exclusion_group_elements').on(table.priceExclusionGroupId, table.priceElementId),
    index('idx_price_exclusion_group_elements_element').on(table.priceElementId),
    orgIsolationPolicy(),
  ],
);

export const pricingSchemeExclusions = commerceSchema.table(
  'pricing_scheme_exclusions',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    pricingSchemeId: uuid('pricing_scheme_id')
      .notNull()
      .references(() => pricingSchemes.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
    procedure: priceExclusionProcedureEnum('procedure').notNull(),
    priceExclusionGroupId: uuid('price_exclusion_group_id')
      .notNull()
      .references(() => priceExclusionGroups.id, { onDelete: 'restrict' }),
    secondPriceExclusionGroupId: uuid('second_price_exclusion_group_id').references(() => priceExclusionGroups.id, {
      onDelete: 'restrict',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_pricing_scheme_exclusions_order').on(table.pricingSchemeId, table.sortOrder),
    check(
      'pricing_scheme_exclusions_second_group_chk',
      sql`(${table.procedure} in ('BEST_BETWEEN_GROUPS', 'LEAST_BETWEEN_GROUPS', 'EXCLUSIVE')) = (${table.secondPriceExclusionGroupId} is not null)`,
    ),
    check(
      'pricing_scheme_exclusions_distinct_groups_chk',
      sql`${table.secondPriceExclusionGroupId} is null or ${table.secondPriceExclusionGroupId} <> ${table.priceExclusionGroupId}`,
    ),
    index('idx_pricing_scheme_exclusions_group').on(table.priceExclusionGroupId),
    index('idx_pricing_scheme_exclusions_second_group').on(table.secondPriceExclusionGroupId),
    orgIsolationPolicy(),
  ],
);

export type PriceExclusionGroup = typeof priceExclusionGroups.$inferSelect;
export type NewPriceExclusionGroup = typeof priceExclusionGroups.$inferInsert;
export type PricingSchemeExclusion = typeof pricingSchemeExclusions.$inferSelect;
export type NewPricingSchemeExclusion = typeof pricingSchemeExclusions.$inferInsert;
