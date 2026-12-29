import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { type AnyColumn, and, eq, exists, inArray, isNull, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type BilledCostCategory,
  CostSourceTypeValues,
  type ExchangeRatio,
  goodsReceiptItems,
  goodsReceiptLines,
  goodsReceiptLots,
  inventoryItemCosts,
  inventoryItemQuantCosts,
  inventoryItemQuants,
  lotPricedByContent,
  purchaseOrderDeliveryCostReceipts,
  purchaseOrderDeliveryCosts,
  purchaseOrderItemDeliveryCosts,
  purchaseOrderItems,
  purchaseOrders,
  receiptLineOrderQty,
  SupplierBillingLineTypeValues,
  supplierBilling,
  supplierBillingLines,
} from '@/db/schema';

const lotLines = alias(goodsReceiptLines, 'lot_lines');
const quantLines = alias(goodsReceiptLines, 'quant_lines');

export type CostingSlice = {
  supplierBillingLineId: string;
  invoicedPrimaryQty: number;
  freePrimaryQty: number;
  // What the line invoices net of its discount and before tax
  netAmount: bigint;
  currencyCode: string;
  exchangeRate: ExchangeRatio;
  orderedPrimaryQty: number;
  orderedFreePrimaryQty: number;
  orderedTotalPrice: bigint;
  // What the order charges for the content of the lot received, with what the lot holds; null when it prices the goods
  contentUnitPrice: bigint | null;
  lotUomQty: number | null;
  lotPrimaryUomQty: number | null;
  orderCurrencyCode: string;
  receiptExchangeRate: ExchangeRatio;
  invoicedReceiptPrimaryQty: number;
  receivedPrimaryQty: number;
  quantId: string;
  quantQuantity: number;
  quantInflowQty: number;
};

export type ChargeLine = {
  id: string;
  unitPrice: bigint;
  discountAmount: bigint;
  currencyCode: string;
  exchangeRate: ExchangeRatio;
};

// A line settling a delivery cost with what the goods receipt it settles took: the kind of cost, the quantity it was
// taken for and what it added to the stock's value
export type DeliveryCostLine = ChargeLine & {
  settledQuantity: number;
  category: BilledCostCategory;
  goodsReceiptItemId: string;
  receiptQuantity: number;
  receiptStockValue: bigint;
};

export type ReceiptQuant = {
  quantId: string;
  receivedPrimaryQty: number;
  unitCost: bigint;
  quantQuantity: number;
  quantInflowQty: number;
};

export type ChargeAllocation = {
  quantId: string;
  allocatedAmount: bigint;
  quantQuantity: number;
  quantInflowQty: number;
};

@Injectable()
export class SupplierBillingCostingDomainRepository extends PrimaryBaseRepository<typeof supplierBillingLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierBillingLines);
  }

  // Returns one slice per goods receipt line of the lot (or item without lots) each item line invoices, with the
  // invoice line, order line and quant facts its costing needs
  async findCostingSlices(supplierBillingId: string): Promise<CostingSlice[]> {
    const invoicedReceipt = (receiptLines: typeof goodsReceiptLines | typeof lotLines): SQL =>
      and(
        eq(receiptLines.goodsReceiptItemId, supplierBillingLines.goodsReceiptItemId),
        or(
          isNull(supplierBillingLines.goodsReceiptLotId),
          eq(receiptLines.goodsReceiptLotId, supplierBillingLines.goodsReceiptLotId),
        ),
      ) as SQL;

    const rows = await this.db
      .select({
        supplierBillingLineId: supplierBillingLines.id,
        invoicedPrimaryQty: supplierBillingLines.invoicedPrimaryQty,
        freePrimaryQty: supplierBillingLines.freePrimaryQty,
        currencyCode: supplierBilling.currencyCode,
        netAmount: sql<bigint>`${supplierBillingLines.lineTotal} - ${supplierBillingLines.taxAmount}`.mapWith(BigInt),
        exchangeRate: supplierBilling.exchangeRate,
        orderedPrimaryQty: purchaseOrderItems.primaryUomQty,
        orderedFreePrimaryQty: purchaseOrderItems.freePrimaryQty,
        orderedTotalPrice: purchaseOrderItems.totalPrice,
        contentUnitPrice: sql<
          bigint | null
        >`case when ${lotPricedByContent()} then ${purchaseOrderItems.contentUnitPrice} end`.mapWith(BigInt),
        lotUomQty: goodsReceiptLots.uomQty,
        lotPrimaryUomQty: goodsReceiptLots.primaryUomQty,
        orderCurrencyCode: purchaseOrderItems.currencyCode,
        receiptExchangeRate: sql<ExchangeRatio>`${goodsReceiptItems.exchangeRate}`,
        invoicedReceiptPrimaryQty: sql<number>`(${this.db
          .select({ total: sql`coalesce(sum(${receiptLineOrderQty(lotLines, purchaseOrderItems)}), 0)` })
          .from(lotLines)
          .where(invoicedReceipt(lotLines))})`.mapWith(Number),
        receivedPrimaryQty: receiptLineOrderQty(goodsReceiptLines, purchaseOrderItems).mapWith(Number),
        quantId: inventoryItemQuants.id,
        quantQuantity: inventoryItemQuants.quantity,
        quantInflowQty: this.inflow(goodsReceiptLines.resolvedQuantId),
      })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .innerJoin(goodsReceiptLines, invoicedReceipt(goodsReceiptLines))
      .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.id, goodsReceiptLines.goodsReceiptItemId))
      .leftJoin(goodsReceiptLots, eq(goodsReceiptLots.id, goodsReceiptLines.goodsReceiptLotId))
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, goodsReceiptLines.resolvedQuantId))
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
        ),
      );
    return rows as CostingSlice[];
  }

  // Returns the charge lines of an invoice with its currency and rate
  async findChargeLines(supplierBillingId: string): Promise<ChargeLine[]> {
    const rows = await this.db
      .select({
        id: supplierBillingLines.id,
        unitPrice: supplierBillingLines.unitPrice,
        discountAmount: supplierBillingLines.discountAmount,
        currencyCode: supplierBilling.currencyCode,
        exchangeRate: supplierBilling.exchangeRate,
      })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.CHARGE),
        ),
      );
    return rows as ChargeLine[];
  }

  // Returns the lines of an invoice settling delivery costs, each with what the goods receipt it settles took
  async findDeliveryCostLines(supplierBillingId: string): Promise<DeliveryCostLine[]> {
    const rows = await this.db
      .select({
        id: supplierBillingLines.id,
        unitPrice: supplierBillingLines.unitPrice,
        discountAmount: supplierBillingLines.discountAmount,
        currencyCode: supplierBilling.currencyCode,
        exchangeRate: supplierBilling.exchangeRate,
        settledQuantity: supplierBillingLines.invoicedPrimaryQty,
        category: purchaseOrderDeliveryCosts.category,
        goodsReceiptItemId: purchaseOrderDeliveryCostReceipts.goodsReceiptItemId,
        receiptQuantity: purchaseOrderDeliveryCostReceipts.quantity,
        receiptStockValue: purchaseOrderDeliveryCostReceipts.stockValue,
      })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .innerJoin(
        purchaseOrderDeliveryCostReceipts,
        eq(purchaseOrderDeliveryCostReceipts.id, supplierBillingLines.deliveryCostReceiptId),
      )
      .innerJoin(
        purchaseOrderItemDeliveryCosts,
        eq(purchaseOrderItemDeliveryCosts.id, purchaseOrderDeliveryCostReceipts.itemDeliveryCostId),
      )
      .innerJoin(
        purchaseOrderDeliveryCosts,
        eq(purchaseOrderDeliveryCosts.id, purchaseOrderItemDeliveryCosts.deliveryCostId),
      )
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.DELIVERY_COST),
        ),
      );
    return rows as DeliveryCostLine[];
  }

  // Returns the lines of an invoice settling costs of import consignments, with its currency and rate
  async findImportCostLines(supplierBillingId: string): Promise<(ChargeLine & { consignmentCostId: string })[]> {
    const rows = await this.db
      .select({
        id: supplierBillingLines.id,
        unitPrice: supplierBillingLines.unitPrice,
        discountAmount: supplierBillingLines.discountAmount,
        currencyCode: supplierBilling.currencyCode,
        exchangeRate: supplierBilling.exchangeRate,
        consignmentCostId: supplierBillingLines.importConsignmentCostId,
      })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.IMPORT_COST),
        ),
      );
    return rows as (ChargeLine & { consignmentCostId: string })[];
  }

  // Returns each quant a goods receipt item landed in, with the primary quantity it put into it and how much of the
  // quant's inflow is still on hand
  findReceiptItemQuants(goodsReceiptItemId: string): Promise<ReceiptQuant[]> {
    return this.db
      .select({
        quantId: inventoryItemQuants.id,
        receivedPrimaryQty: sql<number>`sum(${goodsReceiptLines.primaryUomQty})`.mapWith(Number),
        unitCost: inventoryItemQuants.unitCost,
        quantQuantity: inventoryItemQuants.quantity,
        quantInflowQty: this.inflow(inventoryItemQuants.id),
      })
      .from(goodsReceiptLines)
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, goodsReceiptLines.resolvedQuantId))
      .where(eq(goodsReceiptLines.goodsReceiptItemId, goodsReceiptItemId))
      .groupBy(inventoryItemQuants.id, inventoryItemQuants.unitCost, inventoryItemQuants.quantity);
  }

  // Returns each quant the receipt lots (or items without lots) of an invoice's item lines landed in, with the primary
  // quantity they put into it, its unit cost and how much of its inflow is still on hand
  async findReceiptQuants(supplierBillingId: string): Promise<ReceiptQuant[]> {
    const invoicedByInvoice = this.db
      .select({ id: supplierBillingLines.id })
      .from(supplierBillingLines)
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
          eq(supplierBillingLines.goodsReceiptItemId, goodsReceiptLines.goodsReceiptItemId),
          or(
            isNull(supplierBillingLines.goodsReceiptLotId),
            eq(supplierBillingLines.goodsReceiptLotId, goodsReceiptLines.goodsReceiptLotId),
          ),
        ),
      );
    return this.db
      .select({
        quantId: inventoryItemQuants.id,
        receivedPrimaryQty: sql<number>`sum(${goodsReceiptLines.primaryUomQty})`.mapWith(Number),
        unitCost: inventoryItemQuants.unitCost,
        quantQuantity: inventoryItemQuants.quantity,
        quantInflowQty: this.inflow(inventoryItemQuants.id),
      })
      .from(goodsReceiptLines)
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, goodsReceiptLines.resolvedQuantId))
      .where(exists(invoicedByInvoice))
      .groupBy(inventoryItemQuants.id, inventoryItemQuants.unitCost, inventoryItemQuants.quantity);
  }

  // Returns the quant allocations of the costs booked by the given sources, with each quant's on-hand facts
  async findAllocationsBySources(sourceIds: string[]): Promise<ChargeAllocation[]> {
    if (sourceIds.length === 0) return [];
    return this.db
      .select({
        quantId: inventoryItemQuantCosts.quantId,
        allocatedAmount: inventoryItemQuantCosts.allocatedAmount,
        quantQuantity: inventoryItemQuants.quantity,
        quantInflowQty: this.inflow(inventoryItemQuantCosts.quantId),
      })
      .from(inventoryItemQuantCosts)
      .innerJoin(inventoryItemCosts, eq(inventoryItemCosts.id, inventoryItemQuantCosts.costId))
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, inventoryItemQuantCosts.quantId))
      .where(this.bookedBy(sourceIds));
  }

  // Matches the supplier invoice costs booked by the given sources
  private bookedBy(sourceIds: string[]): SQL {
    return and(
      eq(inventoryItemCosts.sourceType, CostSourceTypeValues.SUPPLIER_BILLING),
      inArray(inventoryItemCosts.sourceId, sourceIds),
    ) as SQL;
  }

  // Sums the primary quantity every receipt line put into the quant
  private inflow(quantId: AnyColumn) {
    return sql<number>`(${this.db
      .select({ total: sql`coalesce(sum(${quantLines.primaryUomQty}), 0)` })
      .from(quantLines)
      .where(eq(quantLines.resolvedQuantId, quantId))})`.mapWith(Number);
  }
}
