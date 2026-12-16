import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { aliasedTable, and, asc, desc, eq, isNotNull, ne, sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import {
  goodsReceiptItems,
  goodsReceiptLots,
  goodsReceipts,
  inventoryItemMrps,
  inventoryItems,
  type NewSupplierBillingHold,
  purchaseOrderItems,
  purchaseOrders,
  type SupplierBillingHold,
  SupplierBillingHoldStatusValues,
  SupplierBillingLineTypeValues,
  type SupplierBillingStatus,
  SupplierBillingStatusValues,
  salesInvoices,
  stockTransferIssueLines,
  stockTransferIssues,
  stockTransferReceiptLines,
  supplierBilling,
  supplierBillingHolds,
  supplierBillingLines,
  supplierPoEnrollments,
  uom,
} from '@/db/schema';

const otherLines = aliasedTable(supplierBillingLines, 'other_invoice_lines');
const otherInvoices = aliasedTable(supplierBilling, 'other_invoices');

export type HoldInvoiceFacts = {
  id: string;
  currencyCode: string;
  exchangeRate: number;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance: bigint;
};

export type TransferHoldLineFacts = {
  supplierBillingLineId: string;
  inventoryItemName: string | null;
  uomSymbol: string | null;
  invoicedPrimaryQty: number;
  issueNumber: string;
  // What the receiving site has received or written off of the line's item from the issue the invoice was raised for
  settledPrimaryQty: number;
  // The issue was taken back before anything of it arrived, so nothing more is coming
  issueReversed: boolean;
};

export type HoldLineFacts = {
  supplierBillingLineId: string;
  purchaseOrderItemId: string;
  inventoryItemName: string | null;
  uomSymbol: string | null;
  invoicedQty: number;
  freeQty: number;
  invoicedPrimaryQty: number;
  freePrimaryQty: number;
  unitPrice: bigint;
  poNumber: string;
  poExchangeRate: number;
  poUnitPrice: bigint;
  poIsEstimatedPrice: boolean;
  poUomQty: number;
  poPrimaryUomQty: number;
  orderedMrp: bigint | null;
  orderedMrpCurrencyCode: string | null;
  poFreePrimaryQty: number;
  poCancelledPrimaryQty: number;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
  hasScheme: boolean;
  otherPostedInvoicedPrimaryQty: number;
  lotNumber: string | null;
  lotExpiryDate: string | null;
  lotMrp: bigint | null;
  receivedDate: string | null;
};

export type PurchaseOrderBillingHoldRow = Pick<
  SupplierBillingHold,
  'id' | 'code' | 'detail' | 'blocksPayment' | 'supplierBillingId' | 'supplierBillingLineId'
> & {
  documentNumber: string;
  invoiceStatus: SupplierBillingStatus;
  purchaseOrderItemId: string | null;
  lotNumber: string | null;
};

@Injectable()
export class SupplierBillingHoldsDomainRepository extends PrimaryBaseRepository<typeof supplierBillingHolds> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierBillingHolds);
  }

  // Returns every hold of an invoice, oldest first
  findByInvoice(supplierBillingId: string): Promise<SupplierBillingHold[]> {
    return this.findAllWithSelect<SupplierBillingHold>({
      where: eq(supplierBillingHolds.supplierBillingId, supplierBillingId),
      orderBy: [asc(supplierBillingHolds.createdAt)],
    });
  }

  // Loads a hold of the given invoice
  findOnInvoice(supplierBillingId: string, id: string): Promise<SupplierBillingHold | undefined> {
    return this.findOne({ id, supplierBillingId });
  }

  // Loads the invoice's rate and currency with its supplier's tolerances in force: the site override at the invoice's
  // site over the supplier's record in the purchasing org of the orders it invoices (else of the override)
  async findInvoiceFacts(supplierBillingId: string): Promise<HoldInvoiceFacts | undefined> {
    const orderingPurchasingOrg = this.db
      .select({ purchasingOrganizationId: purchaseOrders.purchasingOrganizationId })
      .from(supplierBillingLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(eq(supplierBillingLines.supplierBillingId, supplierBilling.id))
      .limit(1);
    const tolerance = <T>(purchasingOrg: AnyPgColumn) => sql<T>`coalesce(${purchasingOrg}, 0)`;
    const [row] = await this.db
      .select({
        id: supplierBilling.id,
        currencyCode: supplierBilling.currencyCode,
        exchangeRate: supplierBilling.exchangeRate,
        priceTolerancePct: tolerance<number>(supplierPoEnrollments.priceTolerancePct).mapWith(Number),
        estimatedPriceTolerancePct: supplierPoEnrollments.estimatedPriceTolerancePct,
        qtyTolerancePct: tolerance<number>(supplierPoEnrollments.qtyTolerancePct).mapWith(Number),
        amountTolerance: tolerance<bigint>(supplierPoEnrollments.amountTolerance).mapWith(BigInt),
      })
      .from(supplierBilling)
      .leftJoin(
        supplierPoEnrollments,
        and(
          eq(supplierPoEnrollments.supplierId, supplierBilling.supplierId),
          eq(supplierPoEnrollments.purchasingOrganizationId, sql`(${orderingPurchasingOrg})`),
        ),
      )
      .where(eq(supplierBilling.id, supplierBillingId))
      .limit(1);
    return row;
  }

  // Returns each line of another legal entity's invoice for a transfer issue with what the receiving site has received or
  // written off of its item from that issue; none on any other invoice
  findTransferLineFacts(supplierBillingId: string): Promise<TransferHoldLineFacts[]> {
    const settled = this.db
      .select({ total: sql`coalesce(sum(${stockTransferReceiptLines.stockQty}), 0)` })
      .from(stockTransferReceiptLines)
      .innerJoin(stockTransferIssueLines, eq(stockTransferIssueLines.id, stockTransferReceiptLines.issueLineId))
      .where(
        and(
          eq(stockTransferIssueLines.issueId, stockTransferIssues.id),
          eq(stockTransferIssueLines.stockTransferItemId, supplierBillingLines.stockTransferItemId),
        ),
      );
    return this.db
      .select({
        supplierBillingLineId: supplierBillingLines.id,
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        invoicedPrimaryQty: sql<number>`${supplierBillingLines.invoicedPrimaryQty}`.mapWith(Number),
        issueNumber: stockTransferIssues.issueNumber,
        settledPrimaryQty: sql<number>`(${settled})`.mapWith(Number),
        issueReversed: sql<boolean>`${stockTransferIssues.reversedAt} is not null`,
      })
      .from(supplierBillingLines)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingLines.supplierBillingId))
      .innerJoin(salesInvoices, eq(salesInvoices.id, supplierBilling.salesInvoiceId))
      .innerJoin(stockTransferIssues, eq(stockTransferIssues.id, salesInvoices.sourceId))
      .leftJoin(inventoryItems, eq(inventoryItems.id, supplierBillingLines.inventoryItemId))
      .leftJoin(uom, eq(uom.id, supplierBillingLines.uomId))
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          isNotNull(supplierBillingLines.stockTransferItemId),
        ),
      )
      .orderBy(asc(supplierBillingLines.createdAt));
  }

  // Returns each item line of an invoice with its PO line's terms, what other posted invoices invoice of that PO line, and its receipt lot
  async findLineFacts(supplierBillingId: string): Promise<HoldLineFacts[]> {
    const otherPostedInvoiced = this.db
      .select({ total: sql`coalesce(sum(${otherLines.invoicedPrimaryQty} + ${otherLines.freePrimaryQty}), 0)` })
      .from(otherLines)
      .innerJoin(otherInvoices, eq(otherInvoices.id, otherLines.supplierBillingId))
      .where(
        and(
          eq(otherLines.purchaseOrderItemId, supplierBillingLines.purchaseOrderItemId),
          eq(otherInvoices.status, SupplierBillingStatusValues.POSTED),
          ne(otherLines.supplierBillingId, supplierBillingId),
        ),
      );
    const rows = await this.db
      .select({
        supplierBillingLineId: supplierBillingLines.id,
        purchaseOrderItemId: supplierBillingLines.purchaseOrderItemId,
        inventoryItemName: inventoryItems.name,
        uomSymbol: uom.symbol,
        invoicedQty: supplierBillingLines.invoicedQty,
        freeQty: supplierBillingLines.freeQty,
        invoicedPrimaryQty: supplierBillingLines.invoicedPrimaryQty,
        freePrimaryQty: supplierBillingLines.freePrimaryQty,
        unitPrice: supplierBillingLines.unitPrice,
        poNumber: purchaseOrders.poNumber,
        poExchangeRate: purchaseOrders.exchangeRate,
        poUnitPrice: purchaseOrderItems.unitPrice,
        poIsEstimatedPrice: purchaseOrderItems.isEstimatedPrice,
        poUomQty: purchaseOrderItems.uomQty,
        poPrimaryUomQty: purchaseOrderItems.primaryUomQty,
        orderedMrp: inventoryItemMrps.amount,
        orderedMrpCurrencyCode: inventoryItemMrps.currencyCode,
        poFreePrimaryQty: purchaseOrderItems.freePrimaryQty,
        poCancelledPrimaryQty: purchaseOrderItems.cancelledPrimaryQty,
        schemeBuyQty: purchaseOrderItems.schemeBuyQty,
        schemeFreeQty: purchaseOrderItems.schemeFreeQty,
        hasScheme: purchaseOrderItems.hasScheme,
        otherPostedInvoicedPrimaryQty: sql<number>`(${otherPostedInvoiced})`.mapWith(Number),
        lotNumber: goodsReceiptLots.lotNumber,
        lotExpiryDate: goodsReceiptLots.expiryDate,
        lotMrp: goodsReceiptLots.mrp,
        receivedDate: goodsReceipts.receivedDate,
      })
      .from(supplierBillingLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .leftJoin(inventoryItems, eq(inventoryItems.id, supplierBillingLines.inventoryItemId))
      .leftJoin(uom, eq(uom.id, supplierBillingLines.uomId))
      .leftJoin(goodsReceiptItems, eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId))
      .leftJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .leftJoin(goodsReceiptLots, eq(goodsReceiptLots.id, supplierBillingLines.goodsReceiptLotId))
      .leftJoin(inventoryItemMrps, eq(inventoryItemMrps.id, purchaseOrderItems.mrpId))
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBillingId),
          eq(supplierBillingLines.lineType, SupplierBillingLineTypeValues.ITEM),
        ),
      )
      .orderBy(asc(supplierBillingLines.createdAt));
    return rows as HoldLineFacts[];
  }

  // Inserts the given holds in one statement
  async insertMany(rows: NewSupplierBillingHold[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(supplierBillingHolds).values(rows);
  }

  // Counts an invoice's open holds that block its payment
  countOpenBlocking(supplierBillingId: string): Promise<number> {
    return this.count(
      and(
        eq(supplierBillingHolds.supplierBillingId, supplierBillingId),
        eq(supplierBillingHolds.status, SupplierBillingHoldStatusValues.OPEN),
        eq(supplierBillingHolds.blocksPayment, true),
      ),
    );
  }

  // Returns the open holds of a purchase order's live invoices on lines invoicing it, newest invoice first
  findOpenForPurchaseOrder(purchaseOrderId: string): Promise<PurchaseOrderBillingHoldRow[]> {
    return this.db
      .select({
        id: supplierBillingHolds.id,
        code: supplierBillingHolds.code,
        detail: supplierBillingHolds.detail,
        blocksPayment: supplierBillingHolds.blocksPayment,
        supplierBillingId: supplierBillingHolds.supplierBillingId,
        supplierBillingLineId: supplierBillingHolds.supplierBillingLineId,
        documentNumber: supplierBilling.documentNumber,
        invoiceStatus: supplierBilling.status,
        purchaseOrderItemId: supplierBillingLines.purchaseOrderItemId,
        lotNumber: goodsReceiptLots.lotNumber,
      })
      .from(supplierBillingHolds)
      .innerJoin(supplierBilling, eq(supplierBilling.id, supplierBillingHolds.supplierBillingId))
      .innerJoin(supplierBillingLines, eq(supplierBillingLines.id, supplierBillingHolds.supplierBillingLineId))
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .leftJoin(goodsReceiptLots, eq(goodsReceiptLots.id, supplierBillingLines.goodsReceiptLotId))
      .where(
        and(
          eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
          eq(supplierBillingHolds.status, SupplierBillingHoldStatusValues.OPEN),
          ne(supplierBilling.status, SupplierBillingStatusValues.CANCELLED),
        ),
      )
      .orderBy(
        desc(supplierBilling.documentDate),
        desc(supplierBilling.createdAt),
        asc(supplierBillingLines.createdAt),
      );
  }
}
