import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  aliasedTable,
  and,
  asc,
  eq,
  exists,
  getColumns,
  gt,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import {
  type BilledCostCategory,
  contentUomSymbolOf,
  customsDeclarations,
  goodsReceiptItems,
  goodsReceiptLots,
  goodsReceipts,
  importConsignmentCosts,
  importConsignments,
  inventoryItems,
  type NewSupplierBillingLine,
  purchaseOrderDeliveryCostReceipts,
  purchaseOrderDeliveryCosts,
  purchaseOrderItemDeliveryCosts,
  purchaseOrderItems,
  purchaseOrders,
  SupplierBillingDocumentTypeValues,
  type SupplierBillingLine,
  SupplierBillingLineTypeValues,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
  supplierBilling,
  supplierBillingLines,
  uom,
} from '@/db/schema';

const primaryUom = aliasedTable(uom, 'primary_uom');
const costReceiptItems = aliasedTable(goodsReceiptItems, 'cost_receipt_items');
const costReceipts = aliasedTable(goodsReceipts, 'cost_receipts');
const costItems = aliasedTable(inventoryItems, 'cost_items');
const costOrders = aliasedTable(purchaseOrders, 'cost_orders');
const ownLines = aliasedTable(supplierBillingLines, 'own_lines');

export type SupplierBillingLineRow = SupplierBillingLine & {
  inventoryItemName: string | null;
  uomSymbol: string | null;
  primaryUomSymbol: string | null;
  purchaseOrderId: string | null;
  poNumber: string | null;
  goodsReceiptId: string | null;
  grNumber: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  mrp: bigint | null;
  contentUomSymbol: string | null;
  // What a line settling a delivery cost or an import cost settles: freight, insurance or customs
  deliveryCostCategory: BilledCostCategory | null;
  importConsignmentId: string | null;
  importConsignmentNumber: string | null;
  declarationNumber: string | null;
};

// What a goods receipt took of a delivery cost, as an invoice line settling it reads it
export type DeliveryCostReceiptRow = {
  id: string;
  payeeSupplierId: string;
  category: BilledCostCategory;
  quantity: number;
  clearedQuantity: number;
  value: bigint;
  inventoryItemName: string;
  primaryUomSymbol: string;
  grNumber: string;
  purchaseOrderId: string;
  poNumber: string;
  poCurrencyCode: string;
  poSiteId: string;
};

export type DeliveryCostClearing = { receiptId: string; quantity: number };

export type SupplierBillingLineInvoicing = Pick<
  SupplierBillingLine,
  'purchaseOrderItemId' | 'invoicedPrimaryQty' | 'freePrimaryQty'
>;

@Injectable()
export class SupplierBillingLinesDomainRepository extends PrimaryBaseRepository<typeof supplierBillingLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierBillingLines);
  }

  // Returns an invoice's lines in entry order with the item, units, order, receipt lot and cost category they name
  findByInvoice(supplierBillingId: string): Promise<SupplierBillingLineRow[]> {
    return this.findAllWithSelect<SupplierBillingLineRow>({
      select: {
        ...getColumns(supplierBillingLines),
        inventoryItemName: sql<string | null>`coalesce(${inventoryItems.name}, ${costItems.name})`,
        uomSymbol: uom.symbol,
        primaryUomSymbol: primaryUom.symbol,
        purchaseOrderId: sql<string | null>`coalesce(${purchaseOrders.id}, ${costOrders.id})`,
        poNumber: sql<string | null>`coalesce(${purchaseOrders.poNumber}, ${costOrders.poNumber})`,
        goodsReceiptId: sql<string | null>`coalesce(${goodsReceipts.id}, ${costReceipts.id})`,
        grNumber: sql<string | null>`coalesce(${goodsReceipts.grNumber}, ${costReceipts.grNumber})`,
        deliveryCostCategory: sql<BilledCostCategory | null>`coalesce(${purchaseOrderDeliveryCosts.category}, ${importConsignmentCosts.category})`,
        importConsignmentId: importConsignments.id,
        importConsignmentNumber: importConsignments.consignmentNumber,
        declarationNumber: customsDeclarations.declarationNumber,
        lotNumber: goodsReceiptLots.lotNumber,
        expiryDate: goodsReceiptLots.expiryDate,
        mrp: goodsReceiptLots.mrp,
        contentUomSymbol: contentUomSymbolOf(supplierBillingLines.contentUomId),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, supplierBillingLines.inventoryItemId) },
        { table: uom, on: eq(uom.id, supplierBillingLines.uomId) },
        { table: purchaseOrderItems, on: eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId) },
        { table: purchaseOrders, on: eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId) },
        { table: goodsReceiptItems, on: eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId) },
        { table: goodsReceipts, on: eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId) },
        { table: goodsReceiptLots, on: eq(goodsReceiptLots.id, supplierBillingLines.goodsReceiptLotId) },
        ...this.deliveryCostJoins(supplierBillingLines.deliveryCostReceiptId),
        {
          table: importConsignmentCosts,
          on: eq(importConsignmentCosts.id, supplierBillingLines.importConsignmentCostId),
        },
        { table: customsDeclarations, on: eq(customsDeclarations.id, supplierBillingLines.customsDeclarationId) },
        {
          table: importConsignments,
          on: sql`${importConsignments.id} = coalesce(${importConsignmentCosts.consignmentId}, ${customsDeclarations.consignmentId})`,
        },
        { table: primaryUom, on: sql`${primaryUom.id} = coalesce(${inventoryItems.uomId}, ${costItems.uomId})` },
      ],
      where: eq(supplierBillingLines.supplierBillingId, supplierBillingId),
      orderBy: [asc(supplierBillingLines.createdAt)],
    });
  }

  // Loads a line only when it is on the invoice
  findOnInvoice(supplierBillingId: string, id: string): Promise<SupplierBillingLine | undefined> {
    return this.findById(id, { where: eq(supplierBillingLines.supplierBillingId, supplierBillingId) });
  }

  // Returns the PO line and invoiced + free primary quantities of each item line of an invoice we accepted
  findInvoicing(supplierBillingId: string): Promise<SupplierBillingLineInvoicing[]> {
    return this.db
      .select({
        purchaseOrderItemId: supplierBillingLines.purchaseOrderItemId,
        invoicedPrimaryQty: supplierBillingLines.invoicedPrimaryQty,
        freePrimaryQty: supplierBillingLines.freePrimaryQty,
      })
      .from(supplierBillingLines)
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
          eq(supplierBillingLines.isRefused, false),
        ),
      );
  }

  // Returns the lines of live supplier invoices billing goods of the given order lines before they were received, which
  // we did not refuse, oldest first; what another of our companies bills is matched to nothing
  findAwaitingGoods(purchaseOrderItemIds: string[]): Promise<SupplierBillingLine[]> {
    if (purchaseOrderItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select(getColumns(supplierBillingLines))
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .where(
        and(
          inArray(supplierBillingLines.purchaseOrderItemId, purchaseOrderItemIds),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
          isNull(supplierBillingLines.goodsReceiptItemId),
          eq(supplierBillingLines.isRefused, false),
          eq(supplierBilling.source, SupplierBillingSourceValues.ENTERED),
          eq(supplierBilling.documentType, SupplierBillingDocumentTypeValues.INVOICE),
          ne(supplierBilling.status, SupplierBillingStatusValues.CANCELLED),
        ),
      )
      .orderBy(asc(supplierBillingLines.createdAt));
  }

  // Returns the lines of an invoice billed but refused
  findRefused(supplierBillingId: string): Promise<SupplierBillingLine[]> {
    return this.findMany({ where: { supplierBillingId, isRefused: true } });
  }

  // What a goods receipt took of a delivery cost, with the order and receipt it is on
  async findDeliveryCostReceipt(id: string): Promise<DeliveryCostReceiptRow | undefined> {
    const [row] = await this.openDeliveryCosts().where(eq(purchaseOrderDeliveryCostReceipts.id, id)).limit(1);
    return row;
  }

  // What goods receipts took of delivery costs that is owed to a supplier and not yet settled in full —
  // or that the invoice itself already settles, so its own lines stay listed — at one site or at every site the
  // request reads, oldest first
  findInvoiceableDeliveryCosts(filter: {
    supplierBillingId: string;
    supplierId: string;
    siteId: string | null;
  }): Promise<DeliveryCostReceiptRow[]> {
    const settledHere = this.db
      .select({ id: ownLines.id })
      .from(ownLines)
      .where(
        and(
          eq(ownLines.supplierBillingId, filter.supplierBillingId),
          eq(ownLines.deliveryCostReceiptId, purchaseOrderDeliveryCostReceipts.id),
        ),
      );
    return this.openDeliveryCosts()
      .where(
        and(
          eq(purchaseOrderDeliveryCostReceipts.payeeSupplierId, filter.supplierId),
          filter.siteId ? eq(costOrders.siteId, filter.siteId) : undefined,
          or(
            gt(purchaseOrderDeliveryCostReceipts.quantity, purchaseOrderDeliveryCostReceipts.clearedQuantity),
            exists(settledHere),
          ),
        ),
      )
      .orderBy(purchaseOrderDeliveryCostReceipts.createdAt, purchaseOrderDeliveryCostReceipts.id);
  }

  // What each line of an invoice settling a delivery cost settles of what a goods receipt took
  async findDeliveryCostClearing(supplierBillingId: string): Promise<DeliveryCostClearing[]> {
    const rows = await this.db
      .select({
        receiptId: supplierBillingLines.deliveryCostReceiptId,
        quantity: supplierBillingLines.invoicedPrimaryQty,
      })
      .from(supplierBillingLines)
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.DELIVERY_COST),
        ),
      );
    return rows.flatMap((row) =>
      row.receiptId === null || row.quantity === null ? [] : [{ receiptId: row.receiptId, quantity: row.quantity }],
    );
  }

  // The quantity the other lines of an invoice settle of what a goods receipt took of a delivery cost
  async findSettledOnInvoice(supplierBillingId: string, receiptId: string, excludeLineId?: string): Promise<string> {
    const [row] = await this.db
      .select({ total: sql<string>`coalesce(sum(${supplierBillingLines.invoicedPrimaryQty}), 0)::text` })
      .from(supplierBillingLines)
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.deliveryCostReceiptId, receiptId),
          excludeLineId ? ne(supplierBillingLines.id, excludeLineId) : undefined,
        ),
      );
    return row.total;
  }

  // The first delivery cost an invoice's lines settle more of than is left to settle of what its goods receipt took
  async findOverSettledDeliveryCost(supplierBillingId: string): Promise<DeliveryCostReceiptRow | undefined> {
    const settled = this.db
      .select({
        receiptId: supplierBillingLines.deliveryCostReceiptId,
        quantity: sql<string>`sum(${supplierBillingLines.invoicedPrimaryQty})`.as('settled_quantity'),
      })
      .from(supplierBillingLines)
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.DELIVERY_COST),
        ),
      )
      .groupBy(supplierBillingLines.deliveryCostReceiptId)
      .as('settled');
    const [row] = await this.openDeliveryCosts()
      .innerJoin(settled, eq(settled.receiptId, purchaseOrderDeliveryCostReceipts.id))
      .where(
        gt(
          settled.quantity,
          sql`${purchaseOrderDeliveryCostReceipts.quantity} - ${purchaseOrderDeliveryCostReceipts.clearedQuantity}`,
        ),
      )
      .limit(1);
    return row;
  }

  // Inserts many lines in one statement
  async createMany(rows: NewSupplierBillingLine[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(supplierBillingLines).values(rows);
  }

  // Deletes every line of an invoice
  async deleteByInvoice(supplierBillingId: string): Promise<void> {
    await this.deleteMany(eq(supplierBillingLines.supplierBillingId, supplierBillingId));
  }

  // What goods receipts took of delivery costs, each with its kind, item, receipt and order
  private openDeliveryCosts() {
    return this.db
      .select({
        id: purchaseOrderDeliveryCostReceipts.id,
        payeeSupplierId: purchaseOrderDeliveryCostReceipts.payeeSupplierId,
        category: purchaseOrderDeliveryCosts.category,
        quantity: purchaseOrderDeliveryCostReceipts.quantity,
        clearedQuantity: purchaseOrderDeliveryCostReceipts.clearedQuantity,
        value: purchaseOrderDeliveryCostReceipts.value,
        inventoryItemName: costItems.name,
        primaryUomSymbol: primaryUom.symbol,
        grNumber: costReceipts.grNumber,
        purchaseOrderId: costOrders.id,
        poNumber: costOrders.poNumber,
        poCurrencyCode: costOrders.currencyCode,
        poSiteId: costOrders.siteId,
      })
      .from(purchaseOrderDeliveryCostReceipts)
      .innerJoin(
        purchaseOrderItemDeliveryCosts,
        eq(purchaseOrderItemDeliveryCosts.id, purchaseOrderDeliveryCostReceipts.itemDeliveryCostId),
      )
      .innerJoin(
        purchaseOrderDeliveryCosts,
        eq(purchaseOrderDeliveryCosts.id, purchaseOrderItemDeliveryCosts.deliveryCostId),
      )
      .innerJoin(costReceiptItems, eq(costReceiptItems.id, purchaseOrderDeliveryCostReceipts.goodsReceiptItemId))
      .innerJoin(costReceipts, eq(costReceipts.id, costReceiptItems.goodsReceiptId))
      .innerJoin(costItems, eq(costItems.id, costReceiptItems.inventoryItemId))
      .innerJoin(primaryUom, eq(primaryUom.id, costItems.uomId))
      .innerJoin(costOrders, eq(costOrders.id, purchaseOrderDeliveryCostReceipts.purchaseOrderId))
      .$dynamic();
  }

  // Joins the receipt, item, order and kind of the delivery cost a line settles
  private deliveryCostJoins(receiptId: typeof supplierBillingLines.deliveryCostReceiptId) {
    return [
      { table: purchaseOrderDeliveryCostReceipts, on: eq(purchaseOrderDeliveryCostReceipts.id, receiptId) },
      {
        table: purchaseOrderItemDeliveryCosts,
        on: eq(purchaseOrderItemDeliveryCosts.id, purchaseOrderDeliveryCostReceipts.itemDeliveryCostId),
      },
      {
        table: purchaseOrderDeliveryCosts,
        on: eq(purchaseOrderDeliveryCosts.id, purchaseOrderItemDeliveryCosts.deliveryCostId),
      },
      {
        table: costReceiptItems,
        on: eq(costReceiptItems.id, purchaseOrderDeliveryCostReceipts.goodsReceiptItemId),
      },
      { table: costReceipts, on: eq(costReceipts.id, costReceiptItems.goodsReceiptId) },
      { table: costItems, on: eq(costItems.id, costReceiptItems.inventoryItemId) },
      { table: costOrders, on: eq(costOrders.id, purchaseOrderDeliveryCostReceipts.purchaseOrderId) },
    ];
  }

  // Clears the variance of every line of an invoice once its costing is reversed
  async clearVariance(supplierBillingId: string): Promise<void> {
    await this.updateMany(eq(supplierBillingLines.supplierBillingId, supplierBillingId), { varianceAmount: 0n });
  }
}
