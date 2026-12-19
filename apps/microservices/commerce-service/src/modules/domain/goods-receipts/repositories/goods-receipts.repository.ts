import { Injectable } from '@nestjs/common';
import type { SearchState } from '@vritti/api-sdk/conditions';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  eq,
  exists,
  getColumns,
  ilike,
  inArray,
  ne,
  notExists,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  type GoodsReceipt,
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  goodsReceiptLines,
  goodsReceiptNumberSeq,
  goodsReceipts,
  type InboundDeliverySource,
  InboundDeliverySourceValues,
  inboundDeliveries,
  orderLinePurchases,
  type PurchaseRef,
  parties,
  purchaseOrderItems,
  purchaseOrders,
  SupplierBillingSourceValues,
  type SupplierBillingStatus,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingLines,
  suppliers,
} from '@/db/schema';

export type GoodsReceiptCounts = {
  itemCount: number;
};

export type GoodsReceiptSelfInvoiceRef = {
  id: string;
  documentNumber: string;
  status: SupplierBillingStatus;
};

export type GoodsReceiptRow = GoodsReceipt &
  GoodsReceiptCounts & {
    supplierName: string | null;
    purchases: PurchaseRef[];
    receiveWithInvoiceInvoiceId: string | null;
    selfInvoices: GoodsReceiptSelfInvoiceRef[];
    deliveryNumber: string;
    deliverySource: InboundDeliverySource;
    carrier: string | null;
    trackingNumber: string | null;
    supplierDeliveryNoteNumber: string | null;
    supplierDeliveryNoteDate: string | null;
    poNumbers: string[];
    expectedDeliveryDate: string | null;
    // Shipped by a site of another of our companies
    suppliedByOtherCompany: boolean;
    isPostable: boolean;
  };

@Injectable()
export class GoodsReceiptsDomainRepository extends PrimaryBaseRepository<typeof goodsReceipts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, goodsReceipts, { sequence: goodsReceiptNumberSeq });
  }

  // Generates the next sequential GR number for the current month
  async generateGrNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `GR-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Loads a receipt with its supplier, inbound delivery, purchase orders and post readiness
  findDetail(id: string): Promise<GoodsReceiptRow | undefined> {
    return this.findById<GoodsReceiptRow>(id, { select: this.selection(), joins: this.joins() });
  }

  // Counts a receipt's items, throwing when it is out of reach
  async findCountsOrThrow(id: string): Promise<GoodsReceiptCounts> {
    const counts = await this.findById<GoodsReceiptCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Goods receipt not found.');
    return counts;
  }

  // Loads the given receipts with their detail, oldest first
  findDetailsByIds(ids: string[]): Promise<GoodsReceiptRow[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<GoodsReceiptRow>({
      select: this.selection(),
      joins: this.joins(),
      where: inArray(goodsReceipts.id, ids),
      orderBy: [asc(goodsReceipts.createdAt)],
    });
  }

  // Returns the receipts with an item on a PO line scheduled for a purchase, oldest first
  findForPurchase(purchaseId: string): Promise<GoodsReceiptRow[]> {
    return this.findAllWithSelect<GoodsReceiptRow>({
      select: this.selection(),
      joins: this.joins(),
      where: orderLinePurchases.include(this.ownOrderLineIds(), purchaseId),
      orderBy: [asc(goodsReceipts.createdAt)],
    });
  }

  // Returns one page of receipts with their supplier, delivery, purchase orders and post readiness
  async findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: GoodsReceiptRow[]; count: number }> {
    return this.findAllAndCount<GoodsReceiptRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // Returns up to limit + 1 receipts after a cursor, for the mobile feed
  async findKeysetForFeed(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
  }): Promise<{ rows: GoodsReceiptRow[]; hasMore: boolean }> {
    return this.findKeyset<GoodsReceiptRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // Matches receipts counting a line of the given purchase order
  countsPurchaseOrder(purchaseOrderId: string): SQL {
    return exists(this.receiptLinesWhere(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId)));
  }

  // Matches receipts counting a line of a purchase order whose number contains the search, when it searches PO numbers
  matchesPurchaseOrderNumber(search: SearchState | null | undefined): SQL | undefined {
    if (!search?.value || (search.columnId !== 'all' && search.columnId !== 'poNumbers')) return undefined;
    return exists(this.receiptLinesWhere(ilike(purchaseOrders.poNumber, `%${search.value}%`)));
  }

  // Selects a receipt with its supplier, purchase and inbound delivery (number, source, carrier, tracking, supplier's delivery note), the supplier invoice it is received with, its orders' numbers, latest line delivery date, item count and post readiness
  private selection() {
    const ownItems = eq(goodsReceiptItems.goodsReceiptId, goodsReceipts.id);
    const itemLines = eq(goodsReceiptLines.goodsReceiptItemId, goodsReceiptItems.id);
    const distributedQuantity = this.db
      .select({ total: sql`coalesce(sum(${goodsReceiptLines.quantity}), 0)` })
      .from(goodsReceiptLines)
      .where(itemLines);
    const unbalancedLine = this.db
      .select({ id: goodsReceiptLines.id })
      .from(goodsReceiptLines)
      .where(and(itemLines, eq(goodsReceiptLines.isBalanced, false)));
    const undistributedItem = this.db
      .select({ id: goodsReceiptItems.id })
      .from(goodsReceiptItems)
      .where(
        and(
          ownItems,
          or(
            sql`(${distributedQuantity}) <> ${goodsReceiptItems.receivedQty} - ${goodsReceiptItems.rejectedQuantity} - ${goodsReceiptItems.writtenOffQuantity}`,
            exists(unbalancedLine),
          ),
        ),
      );
    const anyItem = this.db.select({ id: goodsReceiptItems.id }).from(goodsReceiptItems).where(ownItems);
    const poNumbers = this.db
      .select({ poNumbers: sql`array_agg(distinct ${purchaseOrders.poNumber} order by ${purchaseOrders.poNumber})` })
      .from(goodsReceiptItems)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(ownItems);
    const latestExpectedDeliveryDate = this.db
      .select({ date: sql`max(${purchaseOrderItems.expectedDeliveryDate})` })
      .from(goodsReceiptItems)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .where(ownItems);
    const receiveWithInvoiceInvoice = this.db
      .select({ id: supplierBillingLines.supplierBillingId })
      .from(supplierBillingLines)
      .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId))
      .where(and(ownItems, eq(inboundDeliveries.source, InboundDeliverySourceValues.SUPPLIER_BILLING)))
      .limit(1);
    const selfInvoices = this.db
      .select({
        refs: sql`json_agg(json_build_object('id', ${supplierBilling.id}, 'documentNumber', ${supplierBilling.documentNumber}, 'status', ${supplierBilling.status}) order by ${supplierBilling.documentNumber})`,
      })
      .from(supplierBilling)
      .where(
        and(
          eq(supplierBilling.source, SupplierBillingSourceValues.SELF_INVOICED),
          ne(supplierBilling.status, SupplierBillingStatusValues.CANCELLED),
          exists(
            this.db
              .select({ id: supplierBillingLines.id })
              .from(supplierBillingLines)
              .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId))
              .where(and(ownItems, eq(supplierBillingLines.supplierBillingId, supplierBilling.id))),
          ),
        ),
      );

    return {
      ...getColumns(goodsReceipts),
      supplierName: parties.displayName,
      purchases: orderLinePurchases.refs(this.ownOrderLineIds()),
      receiveWithInvoiceInvoiceId: sql<string | null>`(${receiveWithInvoiceInvoice})`,
      selfInvoices: sql<GoodsReceiptSelfInvoiceRef[]>`coalesce((${selfInvoices}), '[]'::json)`,
      deliveryNumber: inboundDeliveries.deliveryNumber,
      deliverySource: inboundDeliveries.source,
      carrier: inboundDeliveries.carrier,
      trackingNumber: inboundDeliveries.trackingNumber,
      supplierDeliveryNoteNumber: inboundDeliveries.supplierDeliveryNoteNumber,
      supplierDeliveryNoteDate: inboundDeliveries.supplierDeliveryNoteDate,
      poNumbers: sql<string[]>`coalesce((${poNumbers}), '{}')`,
      expectedDeliveryDate: sql<string | null>`(${latestExpectedDeliveryDate})`.mapWith(
        purchaseOrderItems.expectedDeliveryDate,
      ),
      ...this.counts(),
      suppliedByOtherCompany: sql<boolean>`coalesce(${parties.legalEntityId} <> ${goodsReceipts.legalEntityId}, false)`,
      isPostable: sql<boolean>`${and(
        eq(goodsReceipts.status, GoodsReceiptStatusValues.DRAFT),
        exists(anyItem),
        notExists(undistributedItem),
      )}`,
    };
  }

  // Counts the rows each of a receipt's tabs lists: its items, which both its breakdown and its items' cost list
  private counts() {
    return {
      itemCount: this.db.$count(goodsReceiptItems, eq(goodsReceiptItems.goodsReceiptId, goodsReceipts.id)),
    };
  }

  // Selects the receipt's items whose purchase order line and order match the condition
  private receiptLinesWhere(condition: SQL) {
    return this.db
      .select({ id: goodsReceiptItems.id })
      .from(goodsReceiptItems)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(and(eq(goodsReceiptItems.goodsReceiptId, goodsReceipts.id), condition));
  }

  // Joins the supplier with its party and the inbound delivery the receipt is posted against
  private joins() {
    return [
      { table: suppliers, on: eq(suppliers.id, goodsReceipts.supplierId) },
      { table: parties, on: eq(parties.id, suppliers.partyId) },
      { table: inboundDeliveries, on: eq(inboundDeliveries.id, goodsReceipts.inboundDeliveryId) },
    ];
  }

  // Selects the PO lines the outer receipt's items receive
  private ownOrderLineIds() {
    return this.db
      .select({ id: goodsReceiptItems.purchaseOrderItemId })
      .from(goodsReceiptItems)
      .where(eq(goodsReceiptItems.goodsReceiptId, goodsReceipts.id));
  }
}
