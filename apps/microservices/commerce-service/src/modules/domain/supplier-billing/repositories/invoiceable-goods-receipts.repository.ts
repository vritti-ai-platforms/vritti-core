import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { aliasedTable, and, asc, eq, inArray, isNull, ne, not, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  contentUomDecimalsOf,
  contentUomSymbolOf,
  currentSiteId,
  type DisplayUnitRatios,
  displayUnitRatios,
  type ExchangeRatio,
  type GoodsReceiptStatus,
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  goodsReceiptLines,
  goodsReceiptLots,
  goodsReceipts,
  inventoryItems,
  lotPricedByContent,
  orderLinePurchases,
  orderUnitPriceOfLot,
  type PurchaseInvoiceMatching,
  PurchaseInvoiceMatchingValues,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  purchaseOrderItems,
  purchaseOrders,
  receiptLineOrderQty,
  SupplierBillingLineTypeValues,
  SupplierBillingStatusValues,
  selfInvoicedSql,
  supplierBilling,
  supplierBillingLines,
  uom,
} from '@/db/schema';

const receiptUom = aliasedTable(uom, 'receipt_uom');
const invoicingLines = aliasedTable(supplierBillingLines, 'invoicing_lines');
const invoicingInvoices = aliasedTable(supplierBilling, 'invoicing_invoices');
const orderLines = aliasedTable(purchaseOrderItems, 'order_lines');

export type InvoiceableGoodsReceiptRow = {
  goodsReceiptId: string;
  grNumber: string;
  goodsReceiptStatus: GoodsReceiptStatus;
  receivedDate: string;
  goodsReceiptItemId: string;
  goodsReceiptLotId: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  mrp: bigint | null;
  lotCount: number;
  purchaseOrderId: string;
  purchaseIds: string[];
  poNumber: string;
  poStatus: PurchaseOrderStatus;
  // How the order line is invoiced
  invoicing: PurchaseInvoicing;
  fromOwnSite: boolean;
  isEstimatedPrice: boolean;
  poSupplierId: string;
  poPurchasingOrganizationId: string | null;
  poSiteId: string;
  poCurrencyCode: string;
  poExchangeRate: ExchangeRatio;
  // What the order's currency is worth in the legal entity's as the posted receipt valued the item
  receiptExchangeRate: ExchangeRatio;
  purchaseOrderItemId: string;
  poUomQty: number;
  poPrimaryUomQty: number;
  // What the order charges for its unit of what was received: by the lot's own content when priced by content
  poUnitPrice: bigint;
  // What the order charges for the content, with what the lot holds; null when it prices the goods themselves
  contentUomId: string | null;
  contentUnitPrice: bigint | null;
  contentUomSymbol: string | null;
  contentUomDecimals: number | null;
  lotUomQty: number | null;
  lotPrimaryUomQty: number | null;
  inventoryItemId: string;
  inventoryItemName: string | null;
  uomId: string;
  uomSymbol: string;
  primaryUomSymbol: string;
  acceptedPrimaryQty: number;
  invoicedPrimaryQty: number;
};

// An order line an invoice bills goods of that are not received yet
export type InvoiceableOrderLineRow = Pick<
  InvoiceableGoodsReceiptRow,
  | 'purchaseOrderItemId'
  | 'purchaseOrderId'
  | 'poNumber'
  | 'poStatus'
  | 'poSupplierId'
  | 'poSiteId'
  | 'poCurrencyCode'
  | 'poUomQty'
  | 'poPrimaryUomQty'
  | 'poUnitPrice'
  | 'contentUnitPrice'
  | 'invoicing'
  | 'fromOwnSite'
  | 'isEstimatedPrice'
  | 'inventoryItemId'
  | 'inventoryItemName'
  | 'uomId'
  | 'uomSymbol'
  | 'primaryUomSymbol'
> & {
  invoiceMatching: PurchaseInvoiceMatching;
  receivedPrimaryQty: number;
  // What is due of the line and no live invoice bills yet
  openPrimaryQty: number;
};

export type InvoiceableGoodsReceiptWithRatiosRow = InvoiceableGoodsReceiptRow & {
  displayUnitRatios: DisplayUnitRatios;
};

export type InvoiceableGoodsReceiptFilter = {
  supplierId?: string;
  siteId?: string;
  purchaseOrderId?: string;
  purchaseOrderIds?: string[];
  goodsReceiptId?: string;
  excludeSelfInvoiced?: boolean;
  excludeLineId?: string;
};

@Injectable()
export class InvoiceableGoodsReceiptsRepository extends PrimaryBaseRepository<typeof goodsReceiptItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, goodsReceiptItems);
  }

  // Returns the posted receipt lots (or items without lots) of a supplier's or the given orders or receipt at a site with
  // primary quantity left to invoice, leaving out self-invoiced order lines on request, oldest receipt first, with what turns each one's item into its display unit
  async findInvoiceable(filter: InvoiceableGoodsReceiptFilter): Promise<InvoiceableGoodsReceiptWithRatiosRow[]> {
    const accepted = this.acceptedPrimary();
    const invoiced = this.invoicedPrimary(filter.excludeLineId);
    return this.db
      .select({ ...this.selection(accepted, invoiced), displayUnitRatios: displayUnitRatios() })
      .from(goodsReceiptItems)
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, goodsReceiptItems.inventoryItemId))
      .innerJoin(receiptUom, eq(receiptUom.id, goodsReceiptItems.uomId))
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .leftJoin(goodsReceiptLots, eq(goodsReceiptLots.goodsReceiptItemId, goodsReceiptItems.id))
      .where(
        and(
          filter.supplierId ? eq(purchaseOrders.supplierId, filter.supplierId) : undefined,
          eq(purchaseOrders.siteId, filter.siteId ?? currentSiteId()),
          eq(goodsReceipts.status, GoodsReceiptStatusValues.POSTED),
          filter.purchaseOrderId ? eq(purchaseOrders.id, filter.purchaseOrderId) : undefined,
          filter.purchaseOrderIds ? inArray(purchaseOrders.id, filter.purchaseOrderIds) : undefined,
          filter.goodsReceiptId ? eq(goodsReceipts.id, filter.goodsReceiptId) : undefined,
          filter.excludeSelfInvoiced
            ? not(selfInvoicedSql(purchaseOrderItems, sql`${purchaseOrders.supplyingSiteId} is not null`))
            : undefined,
          sql`${accepted} - ${invoiced} > 0`,
        ),
      )
      .orderBy(
        asc(goodsReceipts.receivedDate),
        asc(goodsReceipts.grNumber),
        asc(inventoryItems.name),
        asc(goodsReceiptLots.expiryDate),
      ) as Promise<InvoiceableGoodsReceiptWithRatiosRow[]>;
  }

  // Loads the receipt item a line invoices, with the given lot when it is one of the item's, and what the other live lines invoice of it
  async findForLine(
    goodsReceiptItemId: string,
    goodsReceiptLotId: string | null,
    excludeLineId?: string,
  ): Promise<InvoiceableGoodsReceiptRow | undefined> {
    const lotJoin = goodsReceiptLotId
      ? and(eq(goodsReceiptLots.id, goodsReceiptLotId), eq(goodsReceiptLots.goodsReceiptItemId, goodsReceiptItems.id))
      : sql`false`;
    const [row] = await this.db
      .select(this.selection(this.acceptedPrimary(), this.invoicedPrimary(excludeLineId)))
      .from(goodsReceiptItems)
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, goodsReceiptItems.inventoryItemId))
      .innerJoin(receiptUom, eq(receiptUom.id, goodsReceiptItems.uomId))
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .leftJoin(goodsReceiptLots, lotJoin as SQL)
      .where(eq(goodsReceiptItems.id, goodsReceiptItemId))
      .limit(1);
    return row as InvoiceableGoodsReceiptRow | undefined;
  }

  // Returns each receipt lot (or item without lots) an invoice's item lines invoice, with what every live line invoices of it
  async findInvoicedByInvoice(supplierBillingId: string): Promise<InvoiceableGoodsReceiptRow[]> {
    return this.db
      .selectDistinct(this.selection(this.acceptedPrimary(), this.invoicedPrimary()))
      .from(supplierBillingLines)
      .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId))
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, goodsReceiptItems.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, goodsReceiptItems.inventoryItemId))
      .innerJoin(receiptUom, eq(receiptUom.id, goodsReceiptItems.uomId))
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId))
      .leftJoin(goodsReceiptLots, eq(goodsReceiptLots.id, supplierBillingLines.goodsReceiptLotId))
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
        ),
      ) as Promise<InvoiceableGoodsReceiptRow[]>;
  }

  // Loads the order line an invoice bills goods of that are not received yet
  async findOrderLine(purchaseOrderItemId: string): Promise<InvoiceableOrderLineRow | undefined> {
    const [row] = await this.orderLines().where(eq(purchaseOrderItems.id, purchaseOrderItemId)).limit(1);
    return row as InvoiceableOrderLineRow | undefined;
  }

  // Returns a supplier's order lines at a site whose invoice may come before the goods and which still have something to
  // invoice: matched to the order, on a sent order, priced by the goods themselves
  async findInvoiceableOrderLines(filter: { supplierId: string; siteId: string }): Promise<InvoiceableOrderLineRow[]> {
    const rows = await this.orderLines()
      .where(
        and(
          eq(purchaseOrders.supplierId, filter.supplierId),
          eq(purchaseOrders.siteId, filter.siteId),
          inArray(purchaseOrders.status, [PurchaseOrderStatusValues.SENT, PurchaseOrderStatusValues.CONFIRMED]),
          isNull(purchaseOrders.supplyingSiteId),
          eq(purchaseOrderItems.invoicing, PurchaseInvoicingValues.SUPPLIER_INVOICE),
          eq(purchaseOrderItems.invoiceMatching, PurchaseInvoiceMatchingValues.PURCHASE_ORDER),
          eq(purchaseOrderItems.finalInvoice, false),
          isNull(purchaseOrderItems.contentUnitPrice),
          sql`${this.openOnOrder()} > 0`,
        ),
      )
      .orderBy(asc(purchaseOrders.poNumber), asc(inventoryItems.name));
    return rows as InvoiceableOrderLineRow[];
  }

  // Selects order lines with their order, item and units and what no live invoice bills of them yet
  private orderLines() {
    return this.db
      .select({
        purchaseOrderItemId: purchaseOrderItems.id,
        purchaseOrderId: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        poStatus: purchaseOrders.status,
        poSupplierId: purchaseOrders.supplierId,
        poSiteId: purchaseOrders.siteId,
        poCurrencyCode: purchaseOrders.currencyCode,
        poUomQty: purchaseOrderItems.uomQty,
        poPrimaryUomQty: purchaseOrderItems.primaryUomQty,
        poUnitPrice: purchaseOrderItems.unitPrice,
        contentUnitPrice: purchaseOrderItems.contentUnitPrice,
        invoicing: purchaseOrderItems.invoicing,
        invoiceMatching: purchaseOrderItems.invoiceMatching,
        isEstimatedPrice: purchaseOrderItems.isEstimatedPrice,
        fromOwnSite: sql<boolean>`${purchaseOrders.supplyingSiteId} is not null`,
        inventoryItemId: purchaseOrderItems.inventoryItemId,
        inventoryItemName: inventoryItems.name,
        uomId: purchaseOrderItems.uomId,
        uomSymbol: receiptUom.symbol,
        primaryUomSymbol: uom.symbol,
        receivedPrimaryQty: purchaseOrderItems.receivedPrimaryQty,
        openPrimaryQty: sql<number>`${this.openOnOrder()}`.mapWith(Number),
      })
      .from(purchaseOrderItems)
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, purchaseOrderItems.inventoryItemId))
      .innerJoin(receiptUom, eq(receiptUom.id, purchaseOrderItems.uomId))
      .innerJoin(uom, eq(uom.id, inventoryItems.uomId));
  }

  // What is due of the joined order line less what the lines of live invoices bill of it and we accepted
  private openOnOrder(): SQL {
    const billed = this.db
      .select({ total: sql`coalesce(sum(${invoicingLines.invoicedPrimaryQty} + ${invoicingLines.freePrimaryQty}), 0)` })
      .from(invoicingLines)
      .innerJoin(invoicingInvoices, eq(invoicingInvoices.id, invoicingLines.supplierBillingId))
      .where(
        and(
          eq(invoicingLines.purchaseOrderItemId, purchaseOrderItems.id),
          eq(invoicingLines.isRefused, false),
          ne(invoicingInvoices.status, SupplierBillingStatusValues.CANCELLED),
        ),
      );
    return sql`(${purchaseOrderItems.primaryUomQty} + ${purchaseOrderItems.freePrimaryQty} - ${purchaseOrderItems.cancelledPrimaryQty} - (${billed}))`;
  }

  // Selects a receipt lot (or item) with its receipt, purchase order line, units and the given accepted and invoiced quantities
  private selection(accepted: SQL, invoiced: SQL) {
    return {
      goodsReceiptId: goodsReceipts.id,
      grNumber: goodsReceipts.grNumber,
      goodsReceiptStatus: goodsReceipts.status,
      receivedDate: goodsReceipts.receivedDate,
      goodsReceiptItemId: goodsReceiptItems.id,
      goodsReceiptLotId: goodsReceiptLots.id,
      lotNumber: goodsReceiptLots.lotNumber,
      expiryDate: goodsReceiptLots.expiryDate,
      mrp: goodsReceiptLots.mrp,
      lotCount: this.db.$count(goodsReceiptLots, eq(goodsReceiptLots.goodsReceiptItemId, goodsReceiptItems.id)),
      purchaseOrderId: purchaseOrders.id,
      purchaseIds: orderLinePurchases.ids(
        this.db.select({ id: orderLines.id }).from(orderLines).where(eq(orderLines.id, purchaseOrderItems.id)),
      ),
      poNumber: purchaseOrders.poNumber,
      poStatus: purchaseOrders.status,
      invoicing: purchaseOrderItems.invoicing,
      isEstimatedPrice: purchaseOrderItems.isEstimatedPrice,
      fromOwnSite: sql<boolean>`${purchaseOrders.supplyingSiteId} is not null`,
      poSupplierId: purchaseOrders.supplierId,
      poPurchasingOrganizationId: purchaseOrders.purchasingOrganizationId,
      poSiteId: purchaseOrders.siteId,
      poCurrencyCode: purchaseOrders.currencyCode,
      poExchangeRate: purchaseOrders.exchangeRate,
      receiptExchangeRate: sql<ExchangeRatio>`${goodsReceiptItems.exchangeRate}`,
      purchaseOrderItemId: purchaseOrderItems.id,
      poUomQty: purchaseOrderItems.uomQty,
      poPrimaryUomQty: purchaseOrderItems.primaryUomQty,
      poUnitPrice: orderUnitPriceOfLot(),
      contentUomId: sql<string | null>`case when ${lotPricedByContent()} then ${purchaseOrderItems.contentUomId} end`,
      contentUnitPrice: sql<
        bigint | null
      >`case when ${lotPricedByContent()} then ${purchaseOrderItems.contentUnitPrice} end`.mapWith(BigInt),
      contentUomSymbol: contentUomSymbolOf(purchaseOrderItems.contentUomId),
      contentUomDecimals: contentUomDecimalsOf(purchaseOrderItems.contentUomId),
      lotUomQty: goodsReceiptLots.uomQty,
      lotPrimaryUomQty: goodsReceiptLots.primaryUomQty,
      inventoryItemId: goodsReceiptItems.inventoryItemId,
      inventoryItemName: inventoryItems.name,
      uomId: goodsReceiptItems.uomId,
      uomSymbol: receiptUom.symbol,
      primaryUomSymbol: uom.symbol,
      acceptedPrimaryQty: sql<number>`${accepted}`.mapWith(Number),
      invoicedPrimaryQty: sql<number>`${invoiced}`.mapWith(Number),
    };
  }

  // What the joined lot (or, with no lot, the receipt item) put away: what its receipt lines count for on the order line
  private acceptedPrimary(): SQL {
    const putAway = (match: SQL) =>
      this.db
        .select({ total: sql`coalesce(sum(${receiptLineOrderQty(goodsReceiptLines, purchaseOrderItems)}), 0)` })
        .from(goodsReceiptLines)
        .where(match);
    return sql`(case when ${goodsReceiptLots.id} is null
      then (${putAway(eq(goodsReceiptLines.goodsReceiptItemId, goodsReceiptItems.id))})
      else (${putAway(eq(goodsReceiptLines.goodsReceiptLotId, goodsReceiptLots.id))})
    end)`;
  }

  // What the lines of live invoices invoice (invoiced + free, in primary units) of the joined lot, or of the receipt item when no lot is joined
  private invoicedPrimary(excludeLineId?: string): SQL {
    const invoicedBy = (match: SQL | undefined) =>
      this.db
        .select({
          total: sql`coalesce(sum(${invoicingLines.invoicedPrimaryQty} + ${invoicingLines.freePrimaryQty}), 0)`,
        })
        .from(invoicingLines)
        .innerJoin(invoicingInvoices, eq(invoicingInvoices.id, invoicingLines.supplierBillingId))
        .where(
          and(
            match,
            ne(invoicingInvoices.status, SupplierBillingStatusValues.CANCELLED),
            excludeLineId ? ne(invoicingLines.id, excludeLineId) : undefined,
          ),
        );
    return sql`(case when ${goodsReceiptLots.id} is null
      then (${invoicedBy(and(eq(invoicingLines.goodsReceiptItemId, goodsReceiptItems.id), isNull(invoicingLines.goodsReceiptLotId)))})
      else (${invoicedBy(eq(invoicingLines.goodsReceiptLotId, goodsReceiptLots.id))})
    end)`;
  }
}
