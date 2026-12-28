import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, index, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { pricingSchemes } from './pricing-schemes';

export const catalogs = commerceSchema.table(
  'catalogs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    distributionChannelId: uuid('distribution_channel_id').notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    pricingSchemeId: uuid('pricing_scheme_id')
      .notNull()
      .references(() => pricingSchemes.id, { onDelete: 'restrict' }),
    taxInclusive: boolean('tax_inclusive').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_catalogs_sales_org_channel').on(table.salesOrganizationId, table.distributionChannelId),
    unique('uq_catalogs_sales_org_name').on(table.salesOrganizationId, table.name),
    index('idx_catalogs_pricing_scheme').on(table.pricingSchemeId),
    ...salesOrgOwnedPolicies({ servedReads: true, supplyReads: true }),
  ],
);

export type Catalog = typeof catalogs.$inferSelect;
export type NewCatalog = typeof catalogs.$inferInsert;
