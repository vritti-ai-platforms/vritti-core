import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, gte, inArray, isNull, lte, or, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type CostCategory,
  type DeliveryCostScale,
  deliveryCostScalesOf,
  type ExchangeRatio,
  goodsReceiptItems,
  goodsReceipts,
  inventoryItems,
  type NewPurchaseOrderDeliveryCost,
  type NewPurchaseOrderDeliveryCostReceipt,
  type NewPurchaseOrderItemDeliveryCost,
  type PurchaseOrder,
  type PurchaseOrderDeliveryCost,
  type PurchaseOrderDeliveryCostReceipt,
  type PurchaseOrderItem,
  parties,
  purchaseOrderDeliveryCostReceipts,
  purchaseOrderDeliveryCosts,
  purchaseOrderItemDeliveryCosts,
  purchaseOrderItems,
  purchaseOrders,
  type SupplierDeliveryCost,
  stockUnitsPerUnit,
  supplierDeliveryCosts,
  supplierItems,
  suppliers,
  uom,
} from '@/db/schema';

// What of an order decides the delivery costs it takes from its supplier's terms
export type DeliveryCostOrder = Pick<
  PurchaseOrder,
  | 'id'
  | 'poNumber'
  | 'supplierId'
  | 'purchasingOrganizationId'
  | 'currencyCode'
  | 'exchangeRate'
  | 'orderDate'
  | 'supplyingSiteId'
>;

export type SupplierTerm = SupplierDeliveryCost & { scales: DeliveryCostScale[] };

// A delivery cost on an order with the supplier's term it was copied from, while that term still exists
export type OrderDeliveryCost = PurchaseOrderDeliveryCost & { term: SupplierTerm | null };

export type DeliveryCostOrderLine = Pick<
  PurchaseOrderItem,
  'id' | 'inventoryItemId' | 'totalPrice' | 'primaryUomQty' | 'freePrimaryQty'
>;

export type LineUnitSize = { lineId: string; uomId: string; stockUnitsPerUnit: string | null };

export type DeliveryCostView = PurchaseOrderDeliveryCost & {
  itemName: string | null;
  uomSymbol: string | null;
  payeeSupplierName: string;
};

export type DeliveryCostShareView = {
  deliveryCostId: string;
  purchaseOrderItemId: string;
  itemName: string;
  basisQuantity: string | null;
  value: bigint;
};

export type DeliveryCostReceiptView = Pick<
  PurchaseOrderDeliveryCostReceipt,
  'id' | 'payeeSupplierId' | 'quantity' | 'value' | 'clearedQuantity'
> & {
  deliveryCostId: string;
  grNumber: string;
  itemName: string;
  payeeSupplierName: string;
};

// A line's share of a delivery cost as a goods receipt of the line reads it
export type ReceivableShare = {
  itemDeliveryCostId: string;
  purchaseOrderId: string;
  category: CostCategory;
  payeeSupplierId: string;
  value: bigint;
  currencyCode: string;
  exchangeRate: ExchangeRatio;
  primaryUomQty: number;
  freePrimaryQty: number;
  receivedPrimaryQty: number;
};

const costUnit = alias(uom, 'delivery_cost_unit');
const payee = alias(suppliers, 'order_delivery_cost_payee');
const payeeParty = alias(parties, 'order_delivery_cost_payee_party');
const costLine = alias(purchaseOrderItems, 'delivery_cost_line');

@Injectable()
export class PurchaseOrderDeliveryCostsDomainRepository extends PrimaryBaseRepository<
  typeof purchaseOrderDeliveryCosts
> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchaseOrderDeliveryCosts);
  }

  // Adds delivery costs to an order
  async createMany(costs: NewPurchaseOrderDeliveryCost[]): Promise<void> {
    if (costs.length === 0) return;
    await this.db.insert(purchaseOrderDeliveryCosts).values(costs);
  }

  // Marks an order's lines as having taken their items' delivery costs from the supplier's terms
  async markTermsCopied(lineIds: string[]): Promise<void> {
    if (lineIds.length === 0) return;
    await this.db
      .update(purchaseOrderItems)
      .set({ deliveryCostTermsCopied: true })
      .where(inArray(purchaseOrderItems.id, lineIds));
  }

  // Sets what each line takes of an order's delivery costs: the given shares, and no other
  async replaceShares(purchaseOrderId: string, shares: NewPurchaseOrderItemDeliveryCost[]): Promise<void> {
    const kept = shares.map((share) => sql`(${share.deliveryCostId}::uuid, ${share.purchaseOrderItemId}::uuid)`);
    await this.db
      .delete(purchaseOrderItemDeliveryCosts)
      .where(
        and(
          eq(purchaseOrderItemDeliveryCosts.purchaseOrderId, purchaseOrderId),
          kept.length > 0
            ? sql`(${purchaseOrderItemDeliveryCosts.deliveryCostId}, ${purchaseOrderItemDeliveryCosts.purchaseOrderItemId}) not in (${sql.join(kept, sql`, `)})`
            : undefined,
        ),
      );
    if (shares.length === 0) return;
    await this.db
      .insert(purchaseOrderItemDeliveryCosts)
      .values(shares)
      .onConflictDoUpdate({
        target: [purchaseOrderItemDeliveryCosts.deliveryCostId, purchaseOrderItemDeliveryCosts.purchaseOrderItemId],
        set: { basisQuantity: sql`excluded.basis_quantity`, value: sql`excluded.value` },
      });
  }

  // Removes every delivery cost of an order and lets its lines take their items' costs again
  async clear(purchaseOrderId: string): Promise<void> {
    await this.db
      .delete(purchaseOrderDeliveryCosts)
      .where(eq(purchaseOrderDeliveryCosts.purchaseOrderId, purchaseOrderId));
    await this.db
      .update(purchaseOrderItems)
      .set({ deliveryCostTermsCopied: false })
      .where(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId));
  }

  // Records what goods receipts took of lines' shares
  async createReceipts(receipts: NewPurchaseOrderDeliveryCostReceipt[]): Promise<void> {
    if (receipts.length === 0) return;
    await this.db.insert(purchaseOrderDeliveryCostReceipts).values(receipts);
  }

  // Moves what invoices have settled of what a goods receipt took
  async moveCleared(receiptId: string, quantity: number): Promise<void> {
    await this.db
      .update(purchaseOrderDeliveryCostReceipts)
      .set({ clearedQuantity: sql`${purchaseOrderDeliveryCostReceipts.clearedQuantity} + ${quantity}` })
      .where(eq(purchaseOrderDeliveryCostReceipts.id, receiptId));
  }

  // Names who is paid what a goods receipt took
  async setReceiptPayee(receiptId: string, payeeSupplierId: string): Promise<void> {
    await this.db
      .update(purchaseOrderDeliveryCostReceipts)
      .set({ payeeSupplierId })
      .where(eq(purchaseOrderDeliveryCostReceipts.id, receiptId));
  }

  // What of an order decides its delivery costs
  async findOrder(purchaseOrderId: string): Promise<DeliveryCostOrder | undefined> {
    const [order] = await this.db
      .select({
        id: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        supplierId: purchaseOrders.supplierId,
        purchasingOrganizationId: purchaseOrders.purchasingOrganizationId,
        currencyCode: purchaseOrders.currencyCode,
        exchangeRate: purchaseOrders.exchangeRate,
        orderDate: purchaseOrders.orderDate,
        supplyingSiteId: purchaseOrders.supplyingSiteId,
      })
      .from(purchaseOrders)
      .where(eq(purchaseOrders.id, purchaseOrderId))
      .limit(1);
    return order;
  }

  // The delivery costs agreed with an order's supplier for everything ordered from it, in force on the order's date in
  // its currency
  findSupplierTerms(order: DeliveryCostOrder & { purchasingOrganizationId: string }): Promise<SupplierTerm[]> {
    return this.db
      .select({ ...getColumns(supplierDeliveryCosts), scales: deliveryCostScalesOf(supplierDeliveryCosts.id) })
      .from(supplierDeliveryCosts)
      .where(and(this.termsInForce(order), isNull(supplierDeliveryCosts.supplierItemId)));
  }

  // The delivery costs agreed for the supplier's items on an order's lines that have not taken theirs yet, each with
  // its line
  findItemTerms(
    order: DeliveryCostOrder & { purchasingOrganizationId: string },
  ): Promise<{ lineId: string; term: SupplierTerm }[]> {
    return this.db
      .select({
        lineId: purchaseOrderItems.id,
        term: { ...getColumns(supplierDeliveryCosts), scales: deliveryCostScalesOf(supplierDeliveryCosts.id) },
      })
      .from(purchaseOrderItems)
      .innerJoin(
        supplierItems,
        and(
          eq(supplierItems.supplierId, order.supplierId),
          eq(supplierItems.inventoryItemId, purchaseOrderItems.inventoryItemId),
          eq(supplierItems.uomId, purchaseOrderItems.uomId),
        ),
      )
      .innerJoin(
        supplierDeliveryCosts,
        and(eq(supplierDeliveryCosts.supplierItemId, supplierItems.id), this.termsInForce(order)),
      )
      .where(
        and(eq(purchaseOrderItems.purchaseOrderId, order.id), eq(purchaseOrderItems.deliveryCostTermsCopied, false)),
      );
  }

  // The lines of an order that have not taken their items' delivery costs yet
  async findLineIdsWithoutTerms(purchaseOrderId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: purchaseOrderItems.id })
      .from(purchaseOrderItems)
      .where(
        and(
          eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
          eq(purchaseOrderItems.deliveryCostTermsCopied, false),
        ),
      );
    return rows.map((row) => row.id);
  }

  // An order's delivery costs, each with the supplier's term it was copied from while that term exists
  async findCosts(purchaseOrderId: string): Promise<OrderDeliveryCost[]> {
    const rows = await this.db
      .select({
        cost: getColumns(purchaseOrderDeliveryCosts),
        term: getColumns(supplierDeliveryCosts),
        scales: deliveryCostScalesOf(supplierDeliveryCosts.id),
      })
      .from(purchaseOrderDeliveryCosts)
      .leftJoin(supplierDeliveryCosts, eq(supplierDeliveryCosts.id, purchaseOrderDeliveryCosts.supplierDeliveryCostId))
      .where(eq(purchaseOrderDeliveryCosts.purchaseOrderId, purchaseOrderId))
      .orderBy(purchaseOrderDeliveryCosts.createdAt, purchaseOrderDeliveryCosts.id);
    return rows.map(({ cost, term, scales }) => ({ ...cost, term: term ? { ...term, scales } : null }));
  }

  // What delivery costs are charged on of an order's lines
  findLines(purchaseOrderId: string): Promise<DeliveryCostOrderLine[]> {
    return this.db
      .select({
        id: purchaseOrderItems.id,
        inventoryItemId: purchaseOrderItems.inventoryItemId,
        totalPrice: purchaseOrderItems.totalPrice,
        primaryUomQty: purchaseOrderItems.primaryUomQty,
        freePrimaryQty: purchaseOrderItems.freePrimaryQty,
      })
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId))
      .orderBy(purchaseOrderItems.id);
  }

  // How many stock units of each line's item one of each unit comes to; null where the item can't be counted in it
  findUnitSizes(purchaseOrderId: string, uomIds: string[]): Promise<LineUnitSize[]> {
    if (uomIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        lineId: purchaseOrderItems.id,
        uomId: costUnit.id,
        stockUnitsPerUnit: stockUnitsPerUnit({ id: inventoryItems.id, uomId: inventoryItems.uomId }, costUnit),
      })
      .from(purchaseOrderItems)
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .innerJoin(costUnit, inArray(costUnit.id, uomIds))
      .where(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId));
  }

  // An order's delivery costs as they are shown: the line a cost is for, its unit and who is paid
  findCostViews(purchaseOrderId: string): Promise<DeliveryCostView[]> {
    return this.db
      .select({
        ...getColumns(purchaseOrderDeliveryCosts),
        itemName: inventoryItems.name,
        uomSymbol: costUnit.symbol,
        payeeSupplierName: payeeParty.displayName,
      })
      .from(purchaseOrderDeliveryCosts)
      .innerJoin(payee, eq(payee.id, purchaseOrderDeliveryCosts.payeeSupplierId))
      .innerJoin(payeeParty, eq(payeeParty.id, payee.partyId))
      .leftJoin(costLine, eq(costLine.id, purchaseOrderDeliveryCosts.purchaseOrderItemId))
      .leftJoin(inventoryItems, eq(inventoryItems.id, costLine.inventoryItemId))
      .leftJoin(costUnit, eq(costUnit.id, purchaseOrderDeliveryCosts.uomId))
      .where(eq(purchaseOrderDeliveryCosts.purchaseOrderId, purchaseOrderId))
      .orderBy(
        purchaseOrderDeliveryCosts.category,
        purchaseOrderDeliveryCosts.createdAt,
        purchaseOrderDeliveryCosts.id,
      );
  }

  // What each line takes of an order's delivery costs
  findShareViews(purchaseOrderId: string): Promise<DeliveryCostShareView[]> {
    return this.db
      .select({
        deliveryCostId: purchaseOrderItemDeliveryCosts.deliveryCostId,
        purchaseOrderItemId: purchaseOrderItemDeliveryCosts.purchaseOrderItemId,
        itemName: inventoryItems.name,
        basisQuantity: purchaseOrderItemDeliveryCosts.basisQuantity,
        value: purchaseOrderItemDeliveryCosts.value,
      })
      .from(purchaseOrderItemDeliveryCosts)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderItemDeliveryCosts.purchaseOrderItemId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .where(eq(purchaseOrderItemDeliveryCosts.purchaseOrderId, purchaseOrderId))
      .orderBy(purchaseOrderItems.id);
  }

  // What goods receipts took of an order's delivery costs and what invoices have settled of it
  findReceiptViews(purchaseOrderId: string): Promise<DeliveryCostReceiptView[]> {
    return this.db
      .select({
        id: purchaseOrderDeliveryCostReceipts.id,
        deliveryCostId: purchaseOrderItemDeliveryCosts.deliveryCostId,
        grNumber: goodsReceipts.grNumber,
        itemName: inventoryItems.name,
        payeeSupplierId: purchaseOrderDeliveryCostReceipts.payeeSupplierId,
        payeeSupplierName: payeeParty.displayName,
        quantity: purchaseOrderDeliveryCostReceipts.quantity,
        value: purchaseOrderDeliveryCostReceipts.value,
        clearedQuantity: purchaseOrderDeliveryCostReceipts.clearedQuantity,
      })
      .from(purchaseOrderDeliveryCostReceipts)
      .innerJoin(
        purchaseOrderItemDeliveryCosts,
        eq(purchaseOrderItemDeliveryCosts.id, purchaseOrderDeliveryCostReceipts.itemDeliveryCostId),
      )
      .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.id, purchaseOrderDeliveryCostReceipts.goodsReceiptItemId))
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, goodsReceiptItems.inventoryItemId))
      .innerJoin(payee, eq(payee.id, purchaseOrderDeliveryCostReceipts.payeeSupplierId))
      .innerJoin(payeeParty, eq(payeeParty.id, payee.partyId))
      .where(eq(purchaseOrderDeliveryCostReceipts.purchaseOrderId, purchaseOrderId))
      .orderBy(purchaseOrderDeliveryCostReceipts.createdAt, purchaseOrderDeliveryCostReceipts.id);
  }

  // The shares of delivery costs the given order lines take, each with what a goods receipt needs to take its part
  findReceivableShares(purchaseOrderItemIds: string[]): Promise<(ReceivableShare & { purchaseOrderItemId: string })[]> {
    if (purchaseOrderItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        itemDeliveryCostId: purchaseOrderItemDeliveryCosts.id,
        purchaseOrderItemId: purchaseOrderItemDeliveryCosts.purchaseOrderItemId,
        purchaseOrderId: purchaseOrderItemDeliveryCosts.purchaseOrderId,
        category: purchaseOrderDeliveryCosts.category,
        payeeSupplierId: purchaseOrderDeliveryCosts.payeeSupplierId,
        value: purchaseOrderItemDeliveryCosts.value,
        currencyCode: purchaseOrders.currencyCode,
        exchangeRate: purchaseOrders.exchangeRate,
        primaryUomQty: purchaseOrderItems.primaryUomQty,
        freePrimaryQty: purchaseOrderItems.freePrimaryQty,
        receivedPrimaryQty: purchaseOrderItems.receivedPrimaryQty,
      })
      .from(purchaseOrderItemDeliveryCosts)
      .innerJoin(
        purchaseOrderDeliveryCosts,
        eq(purchaseOrderDeliveryCosts.id, purchaseOrderItemDeliveryCosts.deliveryCostId),
      )
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, purchaseOrderItemDeliveryCosts.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItemDeliveryCosts.purchaseOrderId))
      .where(inArray(purchaseOrderItemDeliveryCosts.purchaseOrderItemId, purchaseOrderItemIds));
  }

  // What a goods receipt took of a delivery cost, by its id
  async findReceipt(id: string): Promise<PurchaseOrderDeliveryCostReceipt | undefined> {
    const [receipt] = await this.db
      .select()
      .from(purchaseOrderDeliveryCostReceipts)
      .where(eq(purchaseOrderDeliveryCostReceipts.id, id))
      .limit(1);
    return receipt;
  }

  // Whether a supplier exists in the organization
  async supplierExists(supplierId: string): Promise<boolean> {
    return (await this.db.$count(suppliers, eq(suppliers.id, supplierId))) > 0;
  }

  // Whether a unit exists in the organization
  async unitExists(uomId: string): Promise<boolean> {
    return (await this.db.$count(uom, eq(uom.id, uomId))) > 0;
  }

  // Whether a line is on an order
  async isLineOfOrder(purchaseOrderItemId: string, purchaseOrderId: string): Promise<boolean> {
    const count = await this.db.$count(
      purchaseOrderItems,
      and(eq(purchaseOrderItems.id, purchaseOrderItemId), eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId)),
    );
    return count > 0;
  }

  // The supplier's terms that apply to an order: its purchasing organization's, in its currency, in force on its date
  private termsInForce(order: DeliveryCostOrder & { purchasingOrganizationId: string }) {
    return and(
      eq(supplierDeliveryCosts.supplierId, order.supplierId),
      eq(supplierDeliveryCosts.purchasingOrganizationId, order.purchasingOrganizationId),
      eq(supplierDeliveryCosts.currencyCode, order.currencyCode),
      lte(supplierDeliveryCosts.validFrom, order.orderDate),
      or(isNull(supplierDeliveryCosts.validTo), gte(supplierDeliveryCosts.validTo, order.orderDate)),
    );
  }
}
