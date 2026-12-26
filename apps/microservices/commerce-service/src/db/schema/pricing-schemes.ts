import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  index,
  integer,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { pricingSchemeStepKindEnum } from './enums';
import { priceElements } from './price-elements';

export const pricingSchemes = commerceSchema.table(
  'pricing_schemes',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_pricing_schemes_org_code').on(table.organizationId, table.code),
    unique('uq_pricing_schemes_org_name').on(table.organizationId, table.name),
    codeCheck('pricing_schemes_code_chk', table.code),
    orgIsolationPolicy(),
  ],
);

export type PricingScheme = typeof pricingSchemes.$inferSelect;
export type NewPricingScheme = typeof pricingSchemes.$inferInsert;

export const pricingSchemeSteps = commerceSchema.table(
  'pricing_scheme_steps',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    pricingSchemeId: uuid('pricing_scheme_id')
      .notNull()
      .references(() => pricingSchemes.id, { onDelete: 'cascade' }),
    stepNumber: integer('step_number').notNull(),
    kind: pricingSchemeStepKindEnum('kind').notNull(),
    priceElementId: uuid('price_element_id').references(() => priceElements.id, { onDelete: 'restrict' }),
    label: varchar('label', { length: 100 }),
    fromStepNumber: integer('from_step_number'),
    toStepNumber: integer('to_step_number'),
    isManual: boolean('is_manual').notNull().default(false),
    isRequired: boolean('is_required').notNull().default(false),
    isStatistical: boolean('is_statistical').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_pricing_scheme_steps_scheme_step').on(table.pricingSchemeId, table.stepNumber),
    check('pricing_scheme_steps_step_number_chk', sql`${table.stepNumber} > 0`),
    check(
      'pricing_scheme_steps_kind_chk',
      sql`case
            when ${table.kind} = 'ELEMENT' then ${table.priceElementId} is not null and ${table.label} is null
            else ${table.priceElementId} is null and ${table.label} is not null
          end`,
    ),
    check(
      'pricing_scheme_steps_from_step_chk',
      sql`${table.fromStepNumber} is null or (${table.fromStepNumber} > 0 and ${table.fromStepNumber} < ${table.stepNumber})`,
    ),
    check(
      'pricing_scheme_steps_to_step_chk',
      sql`${table.toStepNumber} is null or (${table.fromStepNumber} is not null and ${table.toStepNumber} >= ${table.fromStepNumber} and ${table.toStepNumber} < ${table.stepNumber})`,
    ),
    check(
      'pricing_scheme_steps_flags_chk',
      sql`${table.kind} = 'ELEMENT' or not (${table.isManual} or ${table.isRequired} or ${table.isStatistical})`,
    ),
    index('idx_pricing_scheme_steps_element').on(table.priceElementId),
    orgIsolationPolicy(),
  ],
);

export type PricingSchemeStep = typeof pricingSchemeSteps.$inferSelect;
export type NewPricingSchemeStep = typeof pricingSchemeSteps.$inferInsert;
