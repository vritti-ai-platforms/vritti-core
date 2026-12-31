import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import {
  aliasedTable,
  and,
  asc,
  eq,
  exists,
  getColumns,
  inArray,
  isNotNull,
  isNull,
  ne,
  notExists,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { type SelectPageOptions, type SelectQueryResult } from '@vritti/api-sdk/select';
import {
  categories,
  contentUomSymbolOf,
  type DisplayUnitRatios,
  displayUnitRatios,
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  goodsReceipts,
  InboundDeliveryStatusValues,
  type InventoryTracking,
  inboundDeliveries,
  inboundDeliveryLines,
  inventoryItemMrps,
  inventoryItemSites,
  inventoryItems,
  type PurchaseLineControls,
  type PurchaseOrderItem,
  purchaseItemAllocations,
  purchaseItems,
  purchaseOrderItems,
  purchaseOrderScheduleLines,
  purchaseOrders,
  SiteItemStatusValues,
  SupplierBillingStatusValues,
  type SupplierItemPurchasingData,
  supplierBilling,
  supplierBillingLines,
  supplierItemPurchasingData,
  supplierItems,
  supplierPoEnrollments,
  uom,
} from '@/db/schema';

const orderUom = aliasedTable(uom, 'order_uom');

export type SupplierItemTolerances = Pick<
  SupplierItemPurchasingData,
  'underDeliveryTolerancePct' | 'overDeliveryTolerancePct' | 'unlimitedOverDelivery'
>;

export type SupplierItemCopy = Pick<PurchaseOrderItem, 'supplierItemCode' | 'supplierItemName'>;

export type PurchaseOrderItemRow = PurchaseOrderItem & {
  contentUomSymbol: string | null;
  inventoryItemName: string | null;
  tracking: InventoryTracking;
  orderUomSymbol: string;
  orderUomDecimals: number;
  primaryUomSymbol: string;
  mrpAmount: bigint | null;
  mrpCurrencyCode: string | null;
  inboundDeliveryNumbers: string[];
  inboundDeliveryIds: string[];
  inboundDeliveryDates: string[];
  isTaxDateLocked: boolean;
  // Why the order's site has blocked buying the item; null while it has not
  purchasingBlockedReason: string | null;
  // The earliest a purchase item the line orders for is needed by; null when the line orders for none with a date
  neededBy: string | null;
};

export type PurchaseOrderItemTableRow = PurchaseOrderItemRow & { displayUnitRatios: DisplayUnitRatios };

export type PurchaseOrderLineKey = Pick<
  PurchaseOrderItem,
  'inventoryItemId' | 'uomId' | 'mrpId' | 'unitPrice' | 'contentUnitPrice' | 'schemeBuyQty' | 'schemeFreeQty'
>;

export type PurchaseOrderItemCounters = Pick<
  PurchaseOrderItem,
  'receivedPrimaryQty' | 'rejectedPrimaryQty' | 'invoicedPrimaryQty' | 'returnedPrimaryQty' | 'cancelledPrimaryQty'
>;

@Injectable()
export class PurchaseOrderItemsDomainRepository extends PrimaryBaseRepository<typeof purchaseOrderItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, purchaseOrderItems);
  }

  // Returns the lines of one PO as select options
  findForSelectByPurchaseOrder(purchaseOrderId: string, page: SelectPageOptions): Promise<SelectQueryResult> {
    return super.findForSelect({
      ...page,
      value: { default: 'id', allowed: { id: purchaseOrderItems.id } },
      label: { default: 'name', allowed: { name: inventoryItems.name } },
      description: { default: null, allowed: { tracking: inventoryItems.tracking } },
      groupId: {
        default: 'categoryId',
        allowed: {
          categoryId: {
            value: inventoryItems.categoryId,
            groups: { table: categories, id: categories.id, label: categories.name },
          },
        },
      },
      orderBy: { default: 'name', allowed: { name: inventoryItems.name, sku: inventoryItems.sku } },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, purchaseOrderItems.inventoryItemId), type: 'inner' },
        { table: categories, on: eq(categories.id, inventoryItems.categoryId), type: 'left' },
        { table: orderUom, on: eq(orderUom.id, purchaseOrderItems.uomId), type: 'inner' },
      ],
      conditions: [eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId)],
      additionals: {
        allowed: {
          inventoryItemId: purchaseOrderItems.inventoryItemId,
          uomId: purchaseOrderItems.uomId,
          symbol: orderUom.symbol,
          unitPrice: sql<string>`${purchaseOrderItems.unitPrice}`,
          currencyCode: purchaseOrderItems.currencyCode,
          orderedQty: sql<string>`${purchaseOrderItems.uomQty}`,
          primaryUomQty: sql<string>`${purchaseOrderItems.primaryUomQty}`,
          freePrimaryQty: sql<string>`${purchaseOrderItems.freePrimaryQty}`,
          receivedPrimaryQty: sql<string>`${purchaseOrderItems.receivedPrimaryQty}`,
          invoicedPrimaryQty: sql<string>`${purchaseOrderItems.invoicedPrimaryQty}`,
          cancelledPrimaryQty: sql<string>`${purchaseOrderItems.cancelledPrimaryQty}`,
          uomSymbol: orderUom.symbol,
          decimals: orderUom.decimals,
        },
      },
    });
  }

  // Returns every line of a PO
  async findByPurchaseOrderId(purchaseOrderId: string): Promise<PurchaseOrderItemRow[]> {
    return this.findAllWithSelect<PurchaseOrderItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
      orderBy: [asc(inventoryItems.name)],
    });
  }

  // Returns every line of the given POs
  async findByPurchaseOrderIds(purchaseOrderIds: string[]): Promise<PurchaseOrderItemRow[]> {
    if (purchaseOrderIds.length === 0) return [];
    return this.findAllWithSelect<PurchaseOrderItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: inArray(purchaseOrderItems.purchaseOrderId, purchaseOrderIds),
      orderBy: [asc(inventoryItems.name)],
    });
  }

  // Returns the given lines with their item, units and counters
  async findRowsByIds(ids: string[]): Promise<PurchaseOrderItemRow[]> {
    if (ids.length === 0) return [];
    return this.findAllWithSelect<PurchaseOrderItemRow>({
      select: this.selection(),
      joins: this.joins(),
      where: inArray(purchaseOrderItems.id, ids),
    });
  }

  // Returns one page of a PO's lines with what turns each line's item into its display unit
  async findForTable(
    purchaseOrderId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: PurchaseOrderItemTableRow[]; count: number }> {
    return this.findAllAndCount<PurchaseOrderItemTableRow>({
      select: { ...this.selection(), displayUnitRatios: displayUnitRatios() },
      joins: this.joins(),
      ...options,
      where: and(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId), options.where),
    });
  }

  // Returns the order's supplier's code and name for an item in a unit, which a new line keeps; nulls when the supplier
  // has no item in that unit or has not named it
  async findSupplierItemCopy(
    purchaseOrderId: string,
    inventoryItemId: string,
    uomId: string,
  ): Promise<SupplierItemCopy> {
    const [row] = await this.db
      .select({ supplierItemCode: supplierItems.supplierItemCode, supplierItemName: supplierItems.supplierItemName })
      .from(supplierItems)
      .innerJoin(purchaseOrders, eq(purchaseOrders.supplierId, supplierItems.supplierId))
      .where(
        and(
          eq(purchaseOrders.id, purchaseOrderId),
          eq(supplierItems.inventoryItemId, inventoryItemId),
          eq(supplierItems.uomId, uomId),
        ),
      );
    return row ?? { supplierItemCode: null, supplierItemName: null };
  }

  // Returns the controls the order's supplier's buying terms give its lines in its purchasing organization; none once
  // the supplier is no longer enrolled there
  async findSupplierControls(purchaseOrderId: string): Promise<PurchaseLineControls | undefined> {
    const [row] = await this.db
      .select({
        confirmation: supplierPoEnrollments.confirmation,
        invoicing: supplierPoEnrollments.invoicing,
        invoiceMatching: supplierPoEnrollments.invoiceMatching,
        underDeliveryTolerancePct: supplierPoEnrollments.underDeliveryTolerancePct,
        overDeliveryTolerancePct: supplierPoEnrollments.overDeliveryTolerancePct,
        unlimitedOverDelivery: supplierPoEnrollments.unlimitedOverDelivery,
      })
      .from(purchaseOrders)
      .innerJoin(
        supplierPoEnrollments,
        and(
          eq(supplierPoEnrollments.supplierId, purchaseOrders.supplierId),
          eq(supplierPoEnrollments.purchasingOrganizationId, purchaseOrders.purchasingOrganizationId),
        ),
      )
      .where(eq(purchaseOrders.id, purchaseOrderId));
    return row;
  }

  // Returns the delivery tolerances kept for the supplier's item on the order: the order's site's own first, then those
  // for every site of its purchasing organization
  findItemTolerances(
    purchaseOrderId: string,
    inventoryItemId: string,
    uomId: string,
  ): Promise<SupplierItemTolerances[]> {
    return this.db
      .select({
        underDeliveryTolerancePct: supplierItemPurchasingData.underDeliveryTolerancePct,
        overDeliveryTolerancePct: supplierItemPurchasingData.overDeliveryTolerancePct,
        unlimitedOverDelivery: supplierItemPurchasingData.unlimitedOverDelivery,
      })
      .from(purchaseOrders)
      .innerJoin(
        supplierItems,
        and(
          eq(supplierItems.supplierId, purchaseOrders.supplierId),
          eq(supplierItems.inventoryItemId, inventoryItemId),
          eq(supplierItems.uomId, uomId),
        ),
      )
      .innerJoin(
        supplierItemPurchasingData,
        and(
          eq(supplierItemPurchasingData.supplierItemId, supplierItems.id),
          eq(supplierItemPurchasingData.purchasingOrganizationId, purchaseOrders.purchasingOrganizationId),
          or(isNull(supplierItemPurchasingData.siteId), eq(supplierItemPurchasingData.siteId, purchaseOrders.siteId)),
        ),
      )
      .where(eq(purchaseOrders.id, purchaseOrderId))
      .orderBy(sql`${supplierItemPurchasingData.siteId} is null`);
  }

  // Returns the inventory items ordered on a PO
  async findInventoryItemIds(purchaseOrderId: string): Promise<string[]> {
    const rows = await this.query.findMany({ where: { purchaseOrderId } });
    return rows.map((row) => row.inventoryItemId);
  }

  // Loads a line of the given PO
  findOnPurchaseOrder(purchaseOrderId: string, itemId: string): Promise<PurchaseOrderItem | undefined> {
    return this.query.findFirst({ where: { id: itemId, purchaseOrderId } });
  }

  // Loads a line of the given PO with its delivery numbers and tax date lock
  findDetailOnPurchaseOrder(purchaseOrderId: string, itemId: string): Promise<PurchaseOrderItemRow | undefined> {
    return this.findById<PurchaseOrderItemRow>(itemId, {
      select: this.selection(),
      joins: this.joins(),
      where: eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
    });
  }

  // Moves every line of a PO that follows its tax date to the new one
  async setFollowersTaxDate(purchaseOrderId: string, taxDate: string): Promise<number> {
    const { count } = await this.updateMany(
      and(
        eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
        eq(purchaseOrderItems.isTaxDateOverridden, false),
      ) as SQL,
      { taxDate },
    );
    return count;
  }

  // Moves a line's counters by the given primary quantities in one statement; negative amounts move them back
  // Forgets the catalog steps on every line of a PO
  async clearPriceSteps(purchaseOrderId: string): Promise<void> {
    await this.db
      .update(purchaseOrderItems)
      .set({ priceSteps: null, priceSource: null })
      .where(and(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId), isNotNull(purchaseOrderItems.priceSteps)));
  }

  async addToCounters(id: string, deltas: Partial<PurchaseOrderItemCounters>): Promise<void> {
    const moved = Object.fromEntries(
      Object.entries(deltas).map(([key, delta]) => {
        const column = purchaseOrderItems[key as keyof PurchaseOrderItemCounters];
        return [key, sql`${column} + ${delta}`];
      }),
    );
    await this.db.update(purchaseOrderItems).set(moved).where(eq(purchaseOrderItems.id, id));
  }

  // Whether a line that follows the PO's tax date is counted by a posted goods receipt or a posted supplier invoice
  hasLockedFollower(purchaseOrderId: string): Promise<boolean> {
    return this.exists(
      and(
        eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
        eq(purchaseOrderItems.isTaxDateOverridden, false),
        this.taxDateLocked(),
      ) as SQL,
    );
  }

  // Whether another line of the PO already orders the item in the same unit at the same price and scheme
  isOrderedOnSameTerms(purchaseOrderId: string, line: PurchaseOrderLineKey, excludeItemId?: string): Promise<boolean> {
    return this.exists(
      and(
        eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
        eq(purchaseOrderItems.inventoryItemId, line.inventoryItemId),
        eq(purchaseOrderItems.uomId, line.uomId),
        eq(purchaseOrderItems.unitPrice, line.unitPrice),
        line.contentUnitPrice === null
          ? isNull(purchaseOrderItems.contentUnitPrice)
          : eq(purchaseOrderItems.contentUnitPrice, line.contentUnitPrice),
        line.mrpId ? eq(purchaseOrderItems.mrpId, line.mrpId) : isNull(purchaseOrderItems.mrpId),
        sql`${purchaseOrderItems.schemeBuyQty} is not distinct from ${line.schemeBuyQty}`,
        sql`${purchaseOrderItems.schemeFreeQty} is not distinct from ${line.schemeFreeQty}`,
        excludeItemId ? ne(purchaseOrderItems.id, excludeItemId) : undefined,
      ) as SQL,
    );
  }

  // Deletes those of the given lines no schedule line is left on, returning their ids
  async deleteUnscheduled(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    const scheduleLine = this.db
      .select({ one: sql`1` })
      .from(purchaseOrderScheduleLines)
      .where(eq(purchaseOrderScheduleLines.purchaseOrderItemId, purchaseOrderItems.id));
    const rows = await this.db
      .delete(purchaseOrderItems)
      .where(and(inArray(purchaseOrderItems.id, ids), notExists(scheduleLine)))
      .returning({ id: purchaseOrderItems.id });
    return rows.map((row) => row.id);
  }

  // Whether a goods receipt (draft or posted) counts goods against the line
  async isOnGoodsReceipt(itemId: string): Promise<boolean> {
    const [receiptItem] = await this.db
      .select({ id: goodsReceiptItems.id })
      .from(goodsReceiptItems)
      .where(eq(goodsReceiptItems.purchaseOrderItemId, itemId))
      .limit(1);
    return receiptItem !== undefined;
  }

  // Selects a PO line with its item and unit names, its live inbound deliveries' numbers, ids and dates, its tax date lock
  // and why the order's site has blocked buying its item
  private selection() {
    const liveDeliveries = (column: SQL) =>
      this.db
        .select({ values: sql`array_agg(${column} order by ${inboundDeliveries.deliveryNumber})` })
        .from(inboundDeliveryLines)
        .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
        .where(
          and(
            eq(inboundDeliveryLines.purchaseOrderItemId, purchaseOrderItems.id),
            ne(inboundDeliveries.status, InboundDeliveryStatusValues.CANCELLED),
          ),
        );
    return {
      ...getColumns(purchaseOrderItems),
      contentUomSymbol: contentUomSymbolOf(purchaseOrderItems.contentUomId),
      inventoryItemName: inventoryItems.name,
      tracking: inventoryItems.tracking,
      orderUomSymbol: orderUom.symbol,
      orderUomDecimals: orderUom.decimals,
      primaryUomSymbol: uom.symbol,
      mrpAmount: inventoryItemMrps.amount,
      mrpCurrencyCode: inventoryItemMrps.currencyCode,
      inboundDeliveryNumbers: sql<
        string[]
      >`coalesce((${liveDeliveries(sql`${inboundDeliveries.deliveryNumber}`)}), '{}')`,
      inboundDeliveryIds: sql<string[]>`coalesce((${liveDeliveries(sql`${inboundDeliveries.id}::text`)}), '{}')`,
      inboundDeliveryDates: sql<
        string[]
      >`coalesce((${liveDeliveries(sql`${inboundDeliveries.expectedDeliveryDate}::text`)}), '{}')`,
      isTaxDateLocked: sql<boolean>`${this.taxDateLocked()}`,
      purchasingBlockedReason: sql<string | null>`(${this.db
        .select({ reason: inventoryItemSites.blockedReason })
        .from(inventoryItemSites)
        .innerJoin(purchaseOrders, eq(purchaseOrders.siteId, inventoryItemSites.siteId))
        .where(
          and(
            eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId),
            eq(inventoryItemSites.inventoryItemId, purchaseOrderItems.inventoryItemId),
            eq(inventoryItemSites.status, SiteItemStatusValues.BLOCKED),
          ),
        )})`,
      neededBy: sql<string | null>`(${this.db
        .select({ neededBy: sql`min(${purchaseItems.neededBy})::text` })
        .from(purchaseOrderScheduleLines)
        .innerJoin(
          purchaseItemAllocations,
          eq(purchaseItemAllocations.id, purchaseOrderScheduleLines.purchaseItemAllocationId),
        )
        .innerJoin(purchaseItems, eq(purchaseItems.id, purchaseItemAllocations.purchaseItemId))
        .where(eq(purchaseOrderScheduleLines.purchaseOrderItemId, purchaseOrderItems.id))})`,
    };
  }

  // Whether a posted goods receipt or a posted supplier invoice counts the line
  private taxDateLocked(): SQL {
    const postedReceiptItem = this.db
      .select({ id: goodsReceiptItems.id })
      .from(goodsReceiptItems)
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .where(
        and(
          eq(goodsReceiptItems.purchaseOrderItemId, purchaseOrderItems.id),
          eq(goodsReceipts.status, GoodsReceiptStatusValues.POSTED),
        ),
      );
    const postedInvoiceLine = this.db
      .select({ id: supplierBillingLines.id })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .where(
        and(
          eq(supplierBillingLines.purchaseOrderItemId, purchaseOrderItems.id),
          eq(supplierBilling.status, SupplierBillingStatusValues.POSTED),
        ),
      );
    return or(exists(postedReceiptItem), exists(postedInvoiceLine)) as SQL;
  }

  // Joins the inventory item, the ordered unit and the item's primary unit
  private joins(): RepositoryJoin[] {
    return [
      { table: inventoryItems, on: eq(inventoryItems.id, purchaseOrderItems.inventoryItemId), type: 'inner' },
      { table: orderUom, on: eq(orderUom.id, purchaseOrderItems.uomId), type: 'inner' },
      { table: uom, on: eq(uom.id, inventoryItems.uomId), type: 'inner' },
      { table: inventoryItemMrps, on: eq(inventoryItemMrps.id, purchaseOrderItems.mrpId), type: 'left' },
    ];
  }
}
