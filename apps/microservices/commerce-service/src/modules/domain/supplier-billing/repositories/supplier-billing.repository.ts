import { Injectable } from '@nestjs/common';
import type { SearchState } from '@vritti/api-sdk/conditions';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, exists, getColumns, gt, ilike, inArray, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  GoodsReceiptStatusValues,
  goodsReceiptItems,
  goodsReceipts,
  InboundDeliverySourceValues,
  inboundDeliveries,
  orderLinePurchases,
  type PurchaseRef,
  parties,
  partyTaxRegistrations,
  paymentTerms,
  purchaseOrderItems,
  purchaseOrders,
  type SupplierBilling,
  type SupplierBillingDocumentType,
  SupplierBillingDocumentTypeValues,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
  salesInvoices,
  selfInvoiceNumberSeq,
  supplierBilling,
  supplierBillingHolds,
  supplierBillingLines,
  supplierLeEnrollments,
  suppliers,
} from '@/db/schema';

export type SupplierBillingPurchaseRef = PurchaseRef;

export type SupplierBillingRow = SupplierBilling & {
  supplierName: string | null;
  isSupplierPaymentBlocked: boolean;
  paymentTermName: string | null;
  poNumbers: string[];
  purchases: SupplierBillingPurchaseRef[];
  isReceiveWithInvoice: boolean;
  lineCount: number;
};

export type SupplierBillingCounts = {
  lineCount: number;
  holdCount: number;
};

export type SupplierBillingScope = {
  supplierId?: string;
  purchaseOrderId?: string;
};

export type PurchaseOrderBillingSummaryRow = {
  invoiceCount: number;
  heldInvoiceCount: number;
  invoicedPrimaryQty: string;
  duePrimaryQty: string;
};

@Injectable()
export class SupplierBillingDomainRepository extends PrimaryBaseRepository<typeof supplierBilling> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierBilling, { sequence: selfInvoiceNumberSeq });
  }

  // Generates the next self-invoice number for the current month — ours, since we bill ourselves on the supplier's
  // behalf
  async generateSelfInvoiceNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `SBI-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Returns one page of invoices in the scope with their supplier names, order numbers and line counts
  findForTable(
    scope: SupplierBillingScope,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierBillingRow[]; count: number }> {
    return this.findAllAndCount<SupplierBillingRow>({
      select: this.selection(),
      joins: this.joins(),
      where: and(this.scopeWhere(scope), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Loads an invoice in the scope with its names and line count
  findDetail(id: string, scope: SupplierBillingScope = {}): Promise<SupplierBillingRow | undefined> {
    return this.findById<SupplierBillingRow>(id, {
      select: this.selection(),
      joins: this.joins(),
      where: this.scopeWhere(scope),
    });
  }

  // Loads the receiving legal entity's copy of another legal entity's sales invoice with its names and line count
  async findIntercompanyBySalesInvoice(salesInvoiceId: string): Promise<SupplierBillingRow | undefined> {
    const [row] = await this.findAllWithSelect<SupplierBillingRow>({
      select: this.selection(),
      joins: this.joins(),
      where: and(
        eq(supplierBilling.salesInvoiceId, salesInvoiceId),
        eq(supplierBilling.documentType, SupplierBillingDocumentTypeValues.INVOICE),
        eq(supplierBilling.source, SupplierBillingSourceValues.INTERCOMPANY),
      ),
    });
    return row;
  }

  // Counts an invoice's lines and holds, throwing when it is out of the scope or of reach
  async findCountsOrThrow(id: string, scope: SupplierBillingScope = {}): Promise<SupplierBillingCounts> {
    const counts = await this.findById<SupplierBillingCounts>(id, {
      select: this.counts(),
      where: this.scopeWhere(scope),
    });
    if (!counts) throw new NotFoundException('Supplier invoice not found.');
    return counts;
  }

  // Returns the invoices with a line on a PO line scheduled for a purchase, oldest first
  findForPurchase(purchaseId: string): Promise<SupplierBillingRow[]> {
    return this.findAllWithSelect<SupplierBillingRow>({
      select: this.selection(),
      joins: this.joins(),
      where: orderLinePurchases.include(this.ownOrderLineIds(), purchaseId),
      orderBy: [asc(supplierBilling.createdAt)],
    });
  }

  // Returns the numbers of the receipts the invoice's lines invoice that are not posted yet
  async findUnpostedReceiptNumbers(id: string): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ grNumber: goodsReceipts.grNumber })
      .from(supplierBillingLines)
      .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId))
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .where(
        and(eq(supplierBillingLines.supplierBillingId, id), ne(goodsReceipts.status, GoodsReceiptStatusValues.POSTED)),
      );
    return rows.map((row) => row.grNumber);
  }

  // Matches invoices with a line on a purchase order whose number contains the search, when it searches PO numbers
  matchesPurchaseOrderNumber(search: SearchState | null | undefined): SQL | undefined {
    if (!search?.value || (search.columnId !== 'all' && search.columnId !== 'poNumbers')) return undefined;
    return exists(this.linesOnOrdersWhere(ilike(purchaseOrders.poNumber, `%${search.value}%`)));
  }

  // Whether the supplier already has another document of the type with the number
  isDocumentNumberTaken(
    supplierId: string,
    documentType: SupplierBillingDocumentType,
    documentNumber: string,
    excludeId?: string,
  ): Promise<boolean> {
    return this.exists(
      and(
        eq(supplierBilling.supplierId, supplierId),
        eq(supplierBilling.documentType, documentType),
        eq(supplierBilling.documentNumber, documentNumber),
        excludeId ? ne(supplierBilling.id, excludeId) : undefined,
      ) as SQL,
    );
  }

  // Recomputes the header totals from the lines: subtotal before discount and tax, then the discount, tax and total
  async syncTotals(id: string): Promise<void> {
    const lineSum = (amount: SQL) =>
      sql`(${this.db
        .select({ total: sql`coalesce(sum(${amount}), 0)` })
        .from(supplierBillingLines)
        .where(eq(supplierBillingLines.supplierBillingId, id))})`;
    await this.db
      .update(supplierBilling)
      .set({
        subtotal: lineSum(
          sql`${supplierBillingLines.lineTotal} + ${supplierBillingLines.discountAmount} - ${supplierBillingLines.taxAmount}`,
        ),
        discountAmount: lineSum(sql`${supplierBillingLines.discountAmount}`),
        taxAmount: lineSum(sql`${supplierBillingLines.taxAmount}`),
        totalAmount: lineSum(sql`${supplierBillingLines.lineTotal}`),
      })
      .where(eq(supplierBilling.id, id));
  }

  // Counts the live invoices with a line on a purchase order and the held ones, and totals its invoiced and due primary quantities
  async findPurchaseOrderSummary(purchaseOrderId: string): Promise<PurchaseOrderBillingSummaryRow> {
    const liveInvoice = and(
      ne(supplierBilling.status, SupplierBillingStatusValues.CANCELLED),
      exists(this.linesOnOrdersWhere(eq(purchaseOrders.id, purchaseOrderId))),
    );
    const orderLines = eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId);
    const [row] = await this.db
      .select({
        invoiceCount: this.db.$count(supplierBilling, liveInvoice),
        heldInvoiceCount: this.db.$count(supplierBilling, and(liveInvoice, gt(supplierBilling.openHoldCount, 0))),
        invoicedPrimaryQty: sql<string>`(${this.db
          .select({ total: sql`coalesce(sum(${purchaseOrderItems.invoicedPrimaryQty}), 0)` })
          .from(purchaseOrderItems)
          .where(orderLines)})`,
        duePrimaryQty: sql<string>`(${this.db
          .select({
            total: sql`coalesce(sum(${purchaseOrderItems.primaryUomQty} + ${purchaseOrderItems.freePrimaryQty} - ${purchaseOrderItems.cancelledPrimaryQty}), 0)`,
          })
          .from(purchaseOrderItems)
          .where(orderLines)})`,
      })
      .from(purchaseOrders)
      .where(eq(purchaseOrders.id, purchaseOrderId));
    return row ?? { invoiceCount: 0, heldInvoiceCount: 0, invoicedPrimaryQty: '0', duePrimaryQty: '0' };
  }

  // The posted invoices another legal entity raised for the transfer issues, as booked here
  async findIntercompanyIdsForIssues(issueIds: string[]): Promise<string[]> {
    if (issueIds.length === 0) return [];
    const rows = await this.db
      .select({ id: supplierBilling.id })
      .from(supplierBilling)
      .innerJoin(salesInvoices, eq(salesInvoices.id, supplierBilling.salesInvoiceId))
      .where(
        and(
          inArray(salesInvoices.sourceId, issueIds),
          eq(supplierBilling.documentType, SupplierBillingDocumentTypeValues.INVOICE),
          eq(supplierBilling.source, SupplierBillingSourceValues.INTERCOMPANY),
          eq(supplierBilling.status, SupplierBillingStatusValues.POSTED),
        ),
      );
    return rows.map((row) => row.id);
  }

  // Sets the cached count of open holds that block payment
  async setOpenHoldCount(id: string, openHoldCount: number): Promise<void> {
    await this.update(id, { openHoldCount });
  }

  // Whether the tax registration belongs to the supplier's party
  async isRegistrationOfSupplier(supplierId: string, partyTaxRegistrationId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: partyTaxRegistrations.id })
      .from(partyTaxRegistrations)
      .innerJoin(suppliers, eq(suppliers.partyId, partyTaxRegistrations.partyId))
      .where(and(eq(suppliers.id, supplierId), eq(partyTaxRegistrations.id, partyTaxRegistrationId)))
      .limit(1);
    return row !== undefined;
  }

  // Returns the payment term of the first PO the invoice's lines invoice
  async findOrderPaymentTermId(supplierBillingId: string): Promise<string | undefined> {
    const [row] = await this.db
      .select({ paymentTermId: purchaseOrders.paymentTermId })
      .from(supplierBillingLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(eq(supplierBillingLines.supplierBillingId, supplierBillingId))
      .orderBy(asc(supplierBillingLines.createdAt))
      .limit(1);
    return row?.paymentTermId;
  }

  // Selects an invoice with its supplier's name and its payment block at the invoice's LE, payment term, the numbers of the orders its lines
  // invoice and the purchases those lines are scheduled for, whether it is a Receive with Invoice (a line on a receipt of
  // a delivery its invoice created) and its line count
  private selection() {
    const receiveWithInvoiceLine = this.db
      .select({ id: supplierBillingLines.id })
      .from(supplierBillingLines)
      .innerJoin(goodsReceiptItems, eq(goodsReceiptItems.id, supplierBillingLines.goodsReceiptItemId))
      .innerJoin(goodsReceipts, eq(goodsReceipts.id, goodsReceiptItems.goodsReceiptId))
      .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, goodsReceipts.inboundDeliveryId))
      .where(
        and(
          eq(supplierBillingLines.supplierBillingId, supplierBilling.id),
          eq(inboundDeliveries.source, InboundDeliverySourceValues.SUPPLIER_BILLING),
        ),
      );
    const poNumbers = this.db
      .select({ poNumbers: sql`array_agg(distinct ${purchaseOrders.poNumber} order by ${purchaseOrders.poNumber})` })
      .from(supplierBillingLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(eq(supplierBillingLines.supplierBillingId, supplierBilling.id));
    return {
      ...getColumns(supplierBilling),
      supplierName: parties.displayName,
      isSupplierPaymentBlocked: sql<boolean>`coalesce(${supplierLeEnrollments.paymentBlocked}, false)`,
      paymentTermName: paymentTerms.name,
      poNumbers: sql<string[]>`coalesce((${poNumbers}), '{}')`,
      purchases: orderLinePurchases.refs(this.ownOrderLineIds()),
      isReceiveWithInvoice: sql<boolean>`${exists(receiveWithInvoiceLine)}`,
      lineCount: this.db.$count(supplierBillingLines, eq(supplierBillingLines.supplierBillingId, supplierBilling.id)),
    };
  }

  // Counts the rows each of an invoice's tabs lists: its lines and every hold on it, released ones included
  private counts() {
    return {
      lineCount: this.db.$count(supplierBillingLines, eq(supplierBillingLines.supplierBillingId, supplierBilling.id)),
      holdCount: this.db.$count(supplierBillingHolds, eq(supplierBillingHolds.supplierBillingId, supplierBilling.id)),
    };
  }

  // Joins the supplier with its party for its name, its record at the invoice's LE, and the payment term
  private joins() {
    return [
      { table: suppliers, on: eq(suppliers.id, supplierBilling.supplierId) },
      { table: parties, on: eq(parties.id, suppliers.partyId) },
      {
        table: supplierLeEnrollments,
        on: and(
          eq(supplierLeEnrollments.supplierId, supplierBilling.supplierId),
          eq(supplierLeEnrollments.legalEntityId, supplierBilling.legalEntityId),
        ),
      },
      { table: paymentTerms, on: eq(paymentTerms.id, supplierBilling.paymentTermId) },
    ];
  }

  // Narrows invoices to the supplier, or to those with a line on the purchase order, a view lists
  private scopeWhere(scope: SupplierBillingScope): SQL | undefined {
    return and(
      scope.supplierId ? eq(supplierBilling.supplierId, scope.supplierId) : undefined,
      scope.purchaseOrderId ? exists(this.linesOnOrdersWhere(eq(purchaseOrders.id, scope.purchaseOrderId))) : undefined,
    );
  }

  // Selects the PO lines the outer invoice's lines invoice
  private ownOrderLineIds() {
    return this.db
      .select({ id: supplierBillingLines.purchaseOrderItemId })
      .from(supplierBillingLines)
      .where(eq(supplierBillingLines.supplierBillingId, supplierBilling.id));
  }

  // Selects the outer invoice's lines whose purchase order matches the condition
  private linesOnOrdersWhere(condition: SQL) {
    return this.db
      .select({ id: supplierBillingLines.id })
      .from(supplierBillingLines)
      .innerJoin(purchaseOrderItems, eq(purchaseOrderItems.id, supplierBillingLines.purchaseOrderItemId))
      .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderItems.purchaseOrderId))
      .where(and(eq(supplierBillingLines.supplierBillingId, supplierBilling.id), condition));
  }
}
