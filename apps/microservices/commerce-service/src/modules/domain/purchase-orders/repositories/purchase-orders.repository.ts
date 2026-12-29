import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, exists, getColumns, inArray, notExists, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  callerWritesGroupSql,
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  goodsReceipts,
  inboundDeliveries,
  inboundDeliveryLines,
  ORG_GUC,
  orderLinePurchases,
  type PurchaseOrder,
  type PurchaseOrderItem,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  type PurchaseRef,
  parties,
  purchaseOrderItems,
  purchaseOrderNumberSeq,
  purchaseOrders,
  supplierBilling,
  supplierBillingLines,
  suppliers,
} from '@/db/schema';

export type PurchaseOrderLineCounters = Pick<
  PurchaseOrderItem,
  | 'purchaseOrderId'
  | 'primaryUomQty'
  | 'freePrimaryQty'
  | 'receivedPrimaryQty'
  | 'invoicedPrimaryQty'
  | 'returnedPrimaryQty'
  | 'cancelledPrimaryQty'
  | 'deliveryCompleted'
  | 'finalInvoice'
>;

export type PurchaseOrderProgress = Pick<
  PurchaseOrder,
  'id' | 'poNumber' | 'receiptStatus' | 'invoiceStatus' | 'invoiceExpected'
>;

export type PurchaseOrderCounts = {
  itemCount: number;
  inboundDeliveryCount: number;
  goodsReceiptCount: number;
  invoiceCount: number;
};

export type PurchaseOrderRow = PurchaseOrder & {
  supplierName: string | null;
  supplierPartyId: string;
  // The site of ours the supplier is and that site's legal entity; null for an outside supplier
  supplyingSiteId: string | null;
  supplyingLegalEntityId: string | null;
  purchases: PurchaseRef[];
  itemCount: number;
  hasPostedGoodsReceipt: boolean;
  latestExpectedDeliveryDate: string | null;
  isCallersGroup: boolean;
};

export interface OpenDraftKey {
  siteId: string;
  supplierId: string;
  purchasingGroupId: string;
  currencyCode: string;
  fixedOrderDate: string | null;
}

export type PurchaseOrderSupplierFilter = {
  supplierId: string;
  siteId: string;
  statuses: PurchaseOrderStatus[];
};

@Injectable()
export class PurchaseOrdersDomainRepository extends PrimaryBaseRepository<typeof purchaseOrders> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchaseOrders, { sequence: purchaseOrderNumberSeq });
  }

  // The site of ours a supplier supplies from, none for an outside supplier: what a PO to it keeps as its supplying site
  async findSupplyingSiteId(supplierId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ siteId: suppliers.supplyingSiteId })
      .from(suppliers)
      .where(eq(suppliers.id, supplierId))
      .limit(1);
    return row ? row.siteId : null;
  }

  // Generates the next sequential PO number for the current month
  async generatePoNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `PO-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Serializes the drafting of one supplier's open draft PO at a site for a purchasing group in a currency, on its fixed
  // order date when it has one, until the surrounding transaction ends, so two releases cannot both find no draft and
  // both make one
  async lockOpenDraft(key: OpenDraftKey): Promise<void> {
    const lockKey = sql`'po-draft:' || ${sql.raw(ORG_GUC)}::text || ${key.siteId} || ${key.supplierId} || ${key.purchasingGroupId ?? ''} || ${key.currencyCode} || ${key.fixedOrderDate ?? ''}`;
    await this.db.execute(sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`);
  }

  // Loads the supplier's open draft PO at a site for a purchasing group in a currency on the key's fixed order date (or
  // none), at most one by the partial unique index, and locks its row until the surrounding transaction ends
  async findOpenDraftForUpdate(key: OpenDraftKey): Promise<PurchaseOrder | undefined> {
    const [row] = await this.db.select().from(purchaseOrders).where(this.openDraftOf(key)).limit(1).for('update');
    return row;
  }

  // Loads the supplier's open draft PO at a site for a purchasing group in a currency on the key's fixed order date (or
  // none), if any
  async findOpenDraft(key: OpenDraftKey): Promise<PurchaseOrder | undefined> {
    const [row] = await this.db.select().from(purchaseOrders).where(this.openDraftOf(key)).limit(1);
    return row;
  }

  // Whether an error is the database refusing a second open draft PO for the same supplier, site, group, currency and
  // fixed order date
  isOpenDraftConflict(error: unknown, depth = 0): boolean {
    if (!error || typeof error !== 'object' || depth > 5) return false;
    const candidate = error as { code?: unknown; constraint?: unknown; cause?: unknown };
    if (candidate.code === '23505') return candidate.constraint === 'uq_purchase_orders_open_draft';
    return this.isOpenDraftConflict(candidate.cause, depth + 1);
  }

  // Returns a supplier's POs at a site in the given statuses, oldest first
  findForSupplierAtSite(filter: PurchaseOrderSupplierFilter): Promise<PurchaseOrderRow[]> {
    return this.findAllWithSelect<PurchaseOrderRow>({
      select: this.selection(),
      joins: this.joins(),
      where: and(
        eq(purchaseOrders.supplierId, filter.supplierId),
        eq(purchaseOrders.siteId, filter.siteId),
        inArray(purchaseOrders.status, filter.statuses),
      ),
      orderBy: [asc(purchaseOrders.createdAt)],
    });
  }

  // Returns which of the given POs no inbound delivery, goods receipt or supplier invoice line names any more
  async findUnreferencedIds(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const ownLine = (column: AnyPgColumn) =>
      this.db
        .select({ one: sql`1` })
        .from(purchaseOrderItems)
        .where(and(eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id), eq(purchaseOrderItems.id, column)));
    const rows = await this.db
      .select({ id: purchaseOrders.id })
      .from(purchaseOrders)
      .where(
        and(
          inArray(purchaseOrders.id, ids),
          notExists(
            this.db
              .select({ one: sql`1` })
              .from(inboundDeliveryLines)
              .where(exists(ownLine(inboundDeliveryLines.purchaseOrderItemId))),
          ),
          notExists(
            this.db
              .select({ one: sql`1` })
              .from(goodsReceiptItems)
              .where(exists(ownLine(goodsReceiptItems.purchaseOrderItemId))),
          ),
          notExists(
            this.db
              .select({ one: sql`1` })
              .from(supplierBillingLines)
              .where(exists(ownLine(supplierBillingLines.purchaseOrderItemId))),
          ),
        ),
      );
    return rows.map((row) => row.id);
  }

  // Loads a PO with its supplier name, line count and receipt state
  findDetail(id: string): Promise<PurchaseOrderRow | undefined> {
    return this.findById<PurchaseOrderRow>(id, {
      select: this.selection(),
      joins: this.joins(),
    });
  }

  // Counts a PO's lines and the deliveries, receipts and invoices on them, throwing when it is out of reach
  async findCountsOrThrow(id: string): Promise<PurchaseOrderCounts> {
    const counts = await this.findById<PurchaseOrderCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Purchase order not found.');
    return counts;
  }

  // Returns the POs with a line scheduled for a purchase, oldest first
  findForPurchase(purchaseId: string): Promise<PurchaseOrderRow[]> {
    return this.findAllWithSelect<PurchaseOrderRow>({
      select: this.selection(),
      joins: this.joins(),
      where: orderLinePurchases.include(this.ownLineIds(), purchaseId),
      orderBy: [asc(purchaseOrders.createdAt)],
    });
  }

  // Returns one page of POs with their supplier names, line counts and receipt state
  async findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: PurchaseOrderRow[]; count: number }> {
    return this.findAllAndCount<PurchaseOrderRow>({
      select: this.selection(),
      joins: this.joins(),
      ...options,
    });
  }

  // Recalculates the PO total from the sum of its line totals
  async syncTotalAmount(id: string): Promise<void> {
    const lineTotals = this.db
      .select({ total: sql`coalesce(sum(${purchaseOrderItems.totalPrice}), 0)` })
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, id));
    await this.db
      .update(purchaseOrders)
      .set({ totalAmount: sql`(${lineTotals})` })
      .where(eq(purchaseOrders.id, id));
  }

  // Returns the cached receipt and invoicing statuses of the given POs
  async findProgress(ids: string[]): Promise<PurchaseOrderProgress[]> {
    if (ids.length === 0) return [];
    return this.findAllWithSelect<PurchaseOrderProgress>({
      select: {
        id: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        receiptStatus: purchaseOrders.receiptStatus,
        invoiceStatus: purchaseOrders.invoiceStatus,
        invoiceExpected: purchaseOrders.invoiceExpected,
      },
      where: inArray(purchaseOrders.id, ids),
    });
  }

  // Returns the primary-unit counters of every line of the given POs
  async findLineCounters(ids: string[]): Promise<PurchaseOrderLineCounters[]> {
    if (ids.length === 0) return [];
    return this.db
      .select({
        purchaseOrderId: purchaseOrderItems.purchaseOrderId,
        primaryUomQty: purchaseOrderItems.primaryUomQty,
        freePrimaryQty: purchaseOrderItems.freePrimaryQty,
        receivedPrimaryQty: purchaseOrderItems.receivedPrimaryQty,
        invoicedPrimaryQty: purchaseOrderItems.invoicedPrimaryQty,
        returnedPrimaryQty: purchaseOrderItems.returnedPrimaryQty,
        cancelledPrimaryQty: purchaseOrderItems.cancelledPrimaryQty,
        deliveryCompleted: purchaseOrderItems.deliveryCompleted,
        finalInvoice: purchaseOrderItems.finalInvoice,
      })
      .from(purchaseOrderItems)
      .where(inArray(purchaseOrderItems.purchaseOrderId, ids));
  }

  // Returns the POs of the given lines
  async findIdsByItemIds(purchaseOrderItemIds: string[]): Promise<string[]> {
    if (purchaseOrderItemIds.length === 0) return [];
    const rows = await this.db
      .selectDistinct({ id: purchaseOrderItems.purchaseOrderId })
      .from(purchaseOrderItems)
      .where(inArray(purchaseOrderItems.id, purchaseOrderItemIds));
    return rows.map((row) => row.id);
  }

  // Selects a PO with its supplier name, the purchases its lines are scheduled for, line count, posted-receipt lock, its
  // latest line delivery date and whether its purchasing group is one the caller acts for
  private selection() {
    const postedGoodsReceiptItem = this.db
      .select({ id: goodsReceiptItems.id })
      .from(goodsReceiptItems)
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .where(
        and(
          eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id),
          eq(goodsReceipts.status, GoodsReceiptStatusValues.POSTED),
        ),
      );
    const latestExpectedDeliveryDate = this.db
      .select({ date: sql`max(${purchaseOrderItems.expectedDeliveryDate})::text` })
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id));
    return {
      ...getColumns(purchaseOrders),
      supplierName: parties.displayName,
      supplierPartyId: sql<string>`${suppliers.partyId}`,
      supplyingSiteId: sql<string | null>`${suppliers.supplyingSiteId}`,
      supplyingLegalEntityId: sql<
        string | null
      >`case when ${suppliers.supplyingSiteId} is null then null else ${parties.legalEntityId} end`,
      purchases: orderLinePurchases.refs(this.ownLineIds()),
      itemCount: this.db.$count(purchaseOrderItems, eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id)),
      hasPostedGoodsReceipt: sql<boolean>`${exists(postedGoodsReceiptItem)}`,
      latestExpectedDeliveryDate: sql<string | null>`(${latestExpectedDeliveryDate})`,
      isCallersGroup: callerWritesGroupSql(purchaseOrders.purchasingGroupId),
    };
  }

  // Counts the rows each of a PO's tabs lists: its lines, and the inbound deliveries, goods receipts and supplier
  // invoices with a line on one of them
  private counts() {
    const ownLines = eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id);
    const deliveryLine = this.db
      .select({ id: inboundDeliveryLines.id })
      .from(inboundDeliveryLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, inboundDeliveryLines.purchaseOrderItemId))
      .where(and(eq(inboundDeliveryLines.inboundDeliveryId, inboundDeliveries.id), ownLines));
    const receiptItem = this.db
      .select({ id: goodsReceiptItems.id })
      .from(goodsReceiptItems)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .where(and(eq(goodsReceiptItems.goodsReceiptId, goodsReceipts.id), ownLines));
    const invoiceLine = this.db
      .select({ id: supplierBillingLines.id })
      .from(supplierBillingLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .where(and(eq(supplierBillingLines.supplierBillingId, supplierBilling.id), ownLines));
    return {
      itemCount: this.db.$count(purchaseOrderItems, ownLines),
      inboundDeliveryCount: this.db.$count(inboundDeliveries, exists(deliveryLine)),
      goodsReceiptCount: this.db.$count(goodsReceipts, exists(receiptItem)),
      invoiceCount: this.db.$count(supplierBilling, exists(invoiceLine)),
    };
  }

  // Matches the supplier's open draft PO at a site for a purchasing group in a currency: the one fixed to the key's order
  // date when it names one, else the one whose order date is not fixed
  private openDraftOf(key: OpenDraftKey): SQL | undefined {
    return and(
      eq(purchaseOrders.siteId, key.siteId),
      eq(purchaseOrders.supplierId, key.supplierId),
      eq(purchaseOrders.purchasingGroupId, key.purchasingGroupId),
      eq(purchaseOrders.currencyCode, key.currencyCode),
      eq(purchaseOrders.status, PurchaseOrderStatusValues.DRAFT),
      key.fixedOrderDate === null
        ? eq(purchaseOrders.orderDateFixed, false)
        : and(eq(purchaseOrders.orderDateFixed, true), eq(purchaseOrders.orderDate, key.fixedOrderDate)),
    );
  }

  // Joins the supplier and its party for the supplier's name and party
  private joins() {
    return [
      { table: suppliers, on: eq(suppliers.id, purchaseOrders.supplierId) },
      { table: parties, on: eq(parties.id, suppliers.partyId) },
    ];
  }

  // Selects the ids of the outer PO's lines
  private ownLineIds() {
    return this.db
      .select({ id: purchaseOrderItems.id })
      .from(purchaseOrderItems)
      .where(eq(purchaseOrderItems.purchaseOrderId, purchaseOrders.id));
  }
}
