import { and, eq, isNull, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  decimal,
  index,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
  scopeFromOwnerPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { CostCategoryValues, costCategoryEnum, costDistributionMethodEnum, deliveryCostCalculationEnum } from './enums';
import { goodsReceiptItems } from './goods-receipt-items';
import { purchaseOrderItems, purchaseOrders } from './purchase-orders';
import { supplierItems, suppliers } from './suppliers';
import { uom } from './uom';

// One break of a delivery cost as code reads it beside its cost: from this much — a quantity of the cost's unit when it
// is charged per quantity, else a goods value in minor units — the rate becomes this: an amount in minor units, or a
// percentage when the cost is a percentage; lowest first, both written as text
export interface DeliveryCostScale {
  from: string;
  rate: string;
}

// What of an order or an import a supplier other than the one of the goods may bill
export const BILLED_COST_CATEGORIES = [
  CostCategoryValues.FREIGHT,
  CostCategoryValues.INSURANCE,
  CostCategoryValues.CUSTOMS,
] as const;
export type BilledCostCategory = (typeof BILLED_COST_CATEGORIES)[number];

const COST_BILLERS = {
  [CostCategoryValues.FREIGHT]: {
    marked: suppliers.isCarrier,
    cost: 'Freight',
    biller: 'a Carrier',
    article: 'a carrier',
  },
  [CostCategoryValues.INSURANCE]: {
    marked: suppliers.isInsurer,
    cost: 'Insurance',
    biller: 'an Insurer',
    article: 'an insurer',
  },
  [CostCategoryValues.CUSTOMS]: {
    marked: suppliers.isCustomsAgent,
    cost: 'Customs',
    biller: 'a Customs Agent',
    article: 'a customs agent',
  },
} as const satisfies Record<BilledCostCategory, { marked: AnyPgColumn; cost: string; biller: string; article: string }>;

// Whether a supplier other than the one of the goods may bill a cost: an active outside one, marked as a carrier for
// freight, as an insurer for insurance and as a customs agent for customs
export function billsDeliveryCost(category: BilledCostCategory): SQL {
  return and(
    isNull(suppliers.supplyingSiteId),
    eq(suppliers.isActive, true),
    eq(COST_BILLERS[category].marked, true),
  ) as SQL;
}

// What is said when the supplier picked may not bill a cost
export function deliveryCostBillerError(category: BilledCostCategory) {
  const { cost, biller, article } = COST_BILLERS[category];
  return {
    label: `Not ${biller}`,
    detail: `${cost} is billed by the supplier of the goods or by an active supplier marked as ${article}; mark this supplier as ${article} first.`,
    errors: [{ field: 'payeeSupplierId', message: `Not marked as ${article}` }],
  };
}

type DeliveryCostRuleColumns = {
  category: AnyPgColumn;
  calculation: AnyPgColumn;
  wholeOrder: AnyPgColumn;
  distribution: AnyPgColumn;
  amount: AnyPgColumn;
  percent: AnyPgColumn;
  uomId: AnyPgColumn;
};

// A delivery cost is freight, insurance or customs; an amount, an amount per quantity, weight or volume counted in a
// unit, or a percentage; and only a fixed amount can be one amount for the whole order, shared over its lines
function deliveryCostRuleChecks(name: string, table: DeliveryCostRuleColumns) {
  return [
    check(`${name}_category_chk`, sql`${table.category}::text in ('FREIGHT', 'INSURANCE', 'CUSTOMS')`),
    check(
      `${name}_rate_chk`,
      sql`case
        when ${table.calculation}::text = 'PERCENT' then ${table.percent} > 0 and ${table.amount} is null and ${table.uomId} is null
        when ${table.calculation}::text = 'FIXED' then ${table.amount} > 0 and ${table.percent} is null and ${table.uomId} is null
        else ${table.amount} > 0 and ${table.percent} is null and ${table.uomId} is not null end`,
    ),
    check(
      `${name}_whole_order_chk`,
      sql`(${table.wholeOrder} = (${table.distribution} is not null)) and (not ${table.wholeOrder} or ${table.calculation}::text = 'FIXED')`,
    ),
  ];
}

export const supplierDeliveryCosts = commerceSchema.table(
  'supplier_delivery_costs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    supplierItemId: uuid('supplier_item_id').references(() => supplierItems.id, { onDelete: 'cascade' }),
    category: costCategoryEnum('category').$type<BilledCostCategory>().notNull(),
    calculation: deliveryCostCalculationEnum('calculation').notNull(),
    wholeOrder: boolean('whole_order').notNull().default(false),
    distribution: costDistributionMethodEnum('distribution'),
    amount: bigint('amount', { mode: 'bigint' }),
    percent: decimal('percent', { precision: 7, scale: 4, mode: 'number' }),
    uomId: uuid('uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    payeeSupplierId: uuid('payee_supplier_id').references(() => suppliers.id, { onDelete: 'restrict' }),
    validFrom: date('valid_from', { mode: 'string' }).notNull(),
    validTo: date('valid_to', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_supplier_delivery_costs_from')
      .on(
        table.supplierId,
        table.purchasingOrganizationId,
        table.supplierItemId,
        table.category,
        table.calculation,
        table.currencyCode,
        table.validFrom,
      )
      .nullsNotDistinct(),
    index('idx_supplier_delivery_costs_purchasing_org').on(table.purchasingOrganizationId),
    index('idx_supplier_delivery_costs_supplier_item').on(table.supplierItemId),
    index('idx_supplier_delivery_costs_payee').on(table.payeeSupplierId),
    ...deliveryCostRuleChecks('supplier_delivery_costs', table),
    check('supplier_delivery_costs_item_chk', sql`${table.supplierItemId} is null or not ${table.wholeOrder}`),
    check(
      'supplier_delivery_costs_validity_chk',
      sql`${table.validTo} is null or ${table.validTo} >= ${table.validFrom}`,
    ),
    ...purchasingOrgOwnedPolicies(),
  ],
);

export type SupplierDeliveryCost = typeof supplierDeliveryCosts.$inferSelect;
export type NewSupplierDeliveryCost = typeof supplierDeliveryCosts.$inferInsert;

export const supplierDeliveryCostScales = commerceSchema.table(
  'supplier_delivery_cost_scales',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    deliveryCostId: uuid('delivery_cost_id')
      .notNull()
      .references(() => supplierDeliveryCosts.id, { onDelete: 'cascade' }),
    fromQuantity: decimal('from_quantity', { precision: 14, scale: 3, mode: 'string' }),
    fromValue: bigint('from_value', { mode: 'bigint' }),
    amount: bigint('amount', { mode: 'bigint' }),
    percent: decimal('percent', { precision: 7, scale: 4, mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_supplier_delivery_cost_scales_from')
      .on(table.deliveryCostId, table.fromQuantity, table.fromValue)
      .nullsNotDistinct(),
    index('idx_supplier_delivery_cost_scales_purchasing_org').on(table.purchasingOrganizationId),
    check(
      'supplier_delivery_cost_scales_from_chk',
      sql`num_nonnulls(${table.fromQuantity}, ${table.fromValue}) = 1 and coalesce(${table.fromQuantity}, ${table.fromValue}) > 0`,
    ),
    check(
      'supplier_delivery_cost_scales_rate_chk',
      sql`num_nonnulls(${table.amount}, ${table.percent}) = 1 and coalesce(${table.amount}, ${table.percent}) > 0`,
    ),
    ...purchasingOrgOwnedPolicies(),
  ],
);

export type SupplierDeliveryCostScale = typeof supplierDeliveryCostScales.$inferSelect;
export type NewSupplierDeliveryCostScale = typeof supplierDeliveryCostScales.$inferInsert;

// A delivery cost's breaks, lowest first, read beside the cost in the same query
export function deliveryCostScalesOf(deliveryCostId: AnyPgColumn): SQL<DeliveryCostScale[]> {
  // Nested so the columns keep their table names: drizzle writes the columns a select field names directly without
  // them when the query reads one table, which would turn the outer id into the breaks' own
  const from = sql`coalesce(${supplierDeliveryCostScales.fromQuantity}, ${supplierDeliveryCostScales.fromValue})`;
  const rate = sql`coalesce(${supplierDeliveryCostScales.amount}, ${supplierDeliveryCostScales.percent})`;
  const breaks = sql`select coalesce(jsonb_agg(jsonb_build_object('from', ${from}::text, 'rate', ${rate}::text) order by ${from}), '[]'::jsonb) from ${supplierDeliveryCostScales} where ${supplierDeliveryCostScales.deliveryCostId} = ${deliveryCostId}`;
  return sql<DeliveryCostScale[]>`(${breaks})`;
}

export const purchaseOrderDeliveryCosts = commerceSchema.table(
  'purchase_order_delivery_costs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchaseOrderId: uuid('purchase_order_id')
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
    purchaseOrderItemId: uuid('purchase_order_item_id').references(() => purchaseOrderItems.id, {
      onDelete: 'cascade',
    }),
    supplierDeliveryCostId: uuid('supplier_delivery_cost_id').references(() => supplierDeliveryCosts.id, {
      onDelete: 'set null',
    }),
    category: costCategoryEnum('category').$type<BilledCostCategory>().notNull(),
    calculation: deliveryCostCalculationEnum('calculation').notNull(),
    wholeOrder: boolean('whole_order').notNull().default(false),
    distribution: costDistributionMethodEnum('distribution'),
    amount: bigint('amount', { mode: 'bigint' }),
    percent: decimal('percent', { precision: 7, scale: 4, mode: 'number' }),
    uomId: uuid('uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    payeeSupplierId: uuid('payee_supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    isChanged: boolean('is_changed').notNull().default(false),
    amountCurrencyCode: varchar('amount_currency_code', { length: 3 }),
    isRatePending: boolean('is_rate_pending').notNull().default(false),
    value: bigint('value', { mode: 'bigint' }).notNull().default(0n),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchase_order_delivery_costs_kind')
      .on(table.purchaseOrderId, table.purchaseOrderItemId, table.category, table.calculation)
      .nullsNotDistinct(),
    index('idx_purchase_order_delivery_costs_line').on(table.purchaseOrderItemId),
    index('idx_purchase_order_delivery_costs_term').on(table.supplierDeliveryCostId),
    index('idx_purchase_order_delivery_costs_payee').on(table.payeeSupplierId),
    ...deliveryCostRuleChecks('purchase_order_delivery_costs', table),
    check(
      'purchase_order_delivery_costs_line_chk',
      sql`${table.purchaseOrderItemId} is null or not ${table.wholeOrder}`,
    ),
    check('purchase_order_delivery_costs_value_chk', sql`${table.value} >= 0`),
    ...scopeFromOwnerPolicies({
      owner: purchaseOrders,
      fk: table.purchaseOrderId,
      ownerIs: 'siteDocumentWithPurchasingOrgGrouped',
    }),
  ],
);

export type PurchaseOrderDeliveryCost = typeof purchaseOrderDeliveryCosts.$inferSelect;
export type NewPurchaseOrderDeliveryCost = typeof purchaseOrderDeliveryCosts.$inferInsert;

export const purchaseOrderItemDeliveryCosts = commerceSchema.table(
  'purchase_order_item_delivery_costs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchaseOrderId: uuid('purchase_order_id')
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
    deliveryCostId: uuid('delivery_cost_id')
      .notNull()
      .references(() => purchaseOrderDeliveryCosts.id, { onDelete: 'cascade' }),
    purchaseOrderItemId: uuid('purchase_order_item_id')
      .notNull()
      .references(() => purchaseOrderItems.id, { onDelete: 'cascade' }),
    basisQuantity: decimal('basis_quantity', { precision: 14, scale: 3, mode: 'string' }),
    value: bigint('value', { mode: 'bigint' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchase_order_item_delivery_costs').on(table.deliveryCostId, table.purchaseOrderItemId),
    index('idx_purchase_order_item_delivery_costs_order').on(table.purchaseOrderId),
    index('idx_purchase_order_item_delivery_costs_line').on(table.purchaseOrderItemId),
    check('purchase_order_item_delivery_costs_value_chk', sql`${table.value} >= 0`),
    ...scopeFromOwnerPolicies({
      owner: purchaseOrders,
      fk: table.purchaseOrderId,
      ownerIs: 'siteDocumentWithPurchasingOrgGrouped',
    }),
  ],
);

export type PurchaseOrderItemDeliveryCost = typeof purchaseOrderItemDeliveryCosts.$inferSelect;
export type NewPurchaseOrderItemDeliveryCost = typeof purchaseOrderItemDeliveryCosts.$inferInsert;

export const purchaseOrderDeliveryCostReceipts = commerceSchema.table(
  'purchase_order_delivery_cost_receipts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchaseOrderId: uuid('purchase_order_id')
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: 'restrict' }),
    itemDeliveryCostId: uuid('item_delivery_cost_id')
      .notNull()
      .references(() => purchaseOrderItemDeliveryCosts.id, { onDelete: 'restrict' }),
    goodsReceiptItemId: uuid('goods_receipt_item_id')
      .notNull()
      .references(() => goodsReceiptItems.id, { onDelete: 'restrict' }),
    payeeSupplierId: uuid('payee_supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    value: bigint('value', { mode: 'bigint' }).notNull(),
    stockValue: bigint('stock_value', { mode: 'bigint' }).notNull(),
    clearedQuantity: decimal('cleared_quantity', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchase_order_delivery_cost_receipts').on(table.itemDeliveryCostId, table.goodsReceiptItemId),
    index('idx_purchase_order_delivery_cost_receipts_order').on(table.purchaseOrderId),
    index('idx_purchase_order_delivery_cost_receipts_receipt').on(table.goodsReceiptItemId),
    index('idx_purchase_order_delivery_cost_receipts_payee').on(table.payeeSupplierId),
    check(
      'purchase_order_delivery_cost_receipts_cleared_chk',
      sql`${table.clearedQuantity} >= 0 and ${table.clearedQuantity} <= ${table.quantity}`,
    ),
    ...scopeFromOwnerPolicies({
      owner: purchaseOrders,
      fk: table.purchaseOrderId,
      ownerIs: 'siteDocumentWithPurchasingOrgGrouped',
    }),
  ],
);

export type PurchaseOrderDeliveryCostReceipt = typeof purchaseOrderDeliveryCostReceipts.$inferSelect;
export type NewPurchaseOrderDeliveryCostReceipt = typeof purchaseOrderDeliveryCostReceipts.$inferInsert;
