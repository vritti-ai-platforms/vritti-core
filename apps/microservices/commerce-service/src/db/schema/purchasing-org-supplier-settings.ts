import { and, eq, exists, not, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, QueryBuilder, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  currentPurchasingOrgId,
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';

// What the organization lets one of its purchasing orgs add to the organization's records, document by document: the
// supplier items its quotations and purchase orders name, and the MRPs its quotations quote and its purchase orders order
// at; a purchasing org without a row may do all of it
export const purchasingOrgSupplierSettings = commerceSchema.table(
  'purchasing_org_supplier_settings',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    quotationsAddSupplierItems: boolean('quotations_add_supplier_items').notNull().default(true),
    purchaseOrdersAddSupplierItems: boolean('purchase_orders_add_supplier_items').notNull().default(true),
    quotationsAddMrps: boolean('quotations_add_mrps').notNull().default(true),
    purchaseOrdersAddMrps: boolean('purchase_orders_add_mrps').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchasing_org_supplier_settings_purchasing_org').on(table.purchasingOrganizationId),
    ...purchasingOrgOwnedPolicies({ orgWritesOnly: true }),
  ],
);

export type PurchasingOrgSupplierSettings = typeof purchasingOrgSupplierSettings.$inferSelect;
export type NewPurchasingOrgSupplierSettings = typeof purchasingOrgSupplierSettings.$inferInsert;

// Whether the request may add rows: any workspace but a purchasing org's, and a purchasing org unless its row denies it
function requestMayUnless(denied: SQL): SQL {
  return sql`(${currentPurchasingOrgId()} is null or ${not(
    exists(
      new QueryBuilder()
        .select({ one: sql`1` })
        .from(purchasingOrgSupplierSettings)
        .where(and(eq(purchasingOrgSupplierSettings.purchasingOrganizationId, currentPurchasingOrgId()), denied)),
    ),
  )})`;
}

// Whether the request may add supplier items to the organization's suppliers: a purchasing org while any of its documents
// may; the services hold each document to its own rule
export function requestMayAddSupplierItems(): SQL {
  return requestMayUnless(
    and(
      not(purchasingOrgSupplierSettings.quotationsAddSupplierItems),
      not(purchasingOrgSupplierSettings.purchaseOrdersAddSupplierItems),
    ) as SQL,
  );
}

// Whether the request may record new MRPs on the organization's items: a purchasing org while any of its documents may;
// the services hold each document to its own rule
export function requestMayAddItemMrps(): SQL {
  return requestMayUnless(
    and(
      not(purchasingOrgSupplierSettings.quotationsAddMrps),
      not(purchasingOrgSupplierSettings.purchaseOrdersAddMrps),
    ) as SQL,
  );
}
