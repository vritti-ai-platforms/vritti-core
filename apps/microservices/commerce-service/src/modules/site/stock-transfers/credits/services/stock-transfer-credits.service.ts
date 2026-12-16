import type { CreatedSalesCreditNote } from '@domain/sales-invoices/dto/request/create-sales-credit-note.dto';
import { SalesCreditNotesDomainService } from '@domain/sales-invoices/services/sales-credit-notes.service';
import { SalesInvoicesDomainService } from '@domain/sales-invoices/services/sales-invoices.service';
import type { StockTransferRow } from '@domain/stock-transfers/repositories/stock-transfers.repository';
import { StockTransferIssuesDomainService } from '@domain/stock-transfers/services/stock-transfer-issues.service';
import { isIntercompany } from '@domain/stock-transfers/services/stock-transfers.service';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { SalesInvoiceSourceType } from '@/db/schema';

// What one transfer item gives back on an issue's invoice: its quantity in the stock unit, and its value before tax at
// the prices it was invoiced at, in minor units
export type TransferItemCredit = { stockTransferItemId: string; stockQty: Decimal; taxableValue: bigint };

export interface StockTransferCreditRequest {
  transfer: StockTransferRow;
  salesInvoiceId: string;
  items: TransferItemCredit[];
  source: { type: SalesInvoiceSourceType; id: string };
  creditDate: string;
  // The month (1–12) the supplying legal entity's fiscal year starts in
  fiscalYearStartMonth: number;
  // The receiving legal entity's currency, which its holds compare in
  receivingCurrencyCode: string;
  userId: string;
}

@Injectable()
export class StockTransferCreditsService {
  constructor(
    private readonly issuesService: StockTransferIssuesDomainService,
    private readonly salesInvoicesService: SalesInvoicesDomainService,
    private readonly creditNotesService: SalesCreditNotesDomainService,
    private readonly supplierBillingService: SupplierBillingDomainService,
    private readonly supplierBillingHoldsService: SupplierBillingHoldsDomainService,
    private readonly supplierBillingPaymentsService: SupplierBillingPaymentsDomainService,
  ) {}

  // Takes part of an issue's tax invoice back, in the caller's transaction: the supplying site raises its credit note,
  // and to another legal entity the receiving site books it against its copy of the invoice, whose holds and what is
  // owed follow. Ends at the receiving site; the caller returns to its own
  async credit(request: StockTransferCreditRequest): Promise<CreatedSalesCreditNote> {
    const { transfer } = request;
    await this.issuesService.enterSite(transfer.supplyingSiteId, transfer.supplyingLegalEntityId);
    const invoiceLines = await this.salesInvoicesService.findLines(request.salesInvoiceId);
    const creditNote = await this.creditNotesService.create({
      correctsInvoiceId: request.salesInvoiceId,
      sourceType: request.source.type,
      sourceId: request.source.id,
      creditDate: request.creditDate,
      fiscalYearStartMonth: request.fiscalYearStartMonth,
      createdBy: request.userId,
      lines: request.items.map((item) => {
        const line = invoiceLines.find((candidate) => candidate.stockTransferItemId === item.stockTransferItemId);
        if (!line) {
          throw new BadRequestException({
            label: 'Not on the Invoice',
            detail: "An item being credited is not on the issue's tax invoice.",
          });
        }
        return { correctsLineId: line.id, stockQty: item.stockQty.toString(), taxableValue: item.taxableValue };
      }),
    });

    await this.issuesService.enterSite(transfer.siteId, transfer.legalEntityId);
    if (!isIntercompany(transfer)) return creditNote;
    const billing = await this.supplierBillingService.findIntercompanyBySalesInvoice(request.salesInvoiceId);
    if (!billing) {
      throw new BadRequestException({
        label: 'Invoice Not Booked',
        detail: 'The receiving company has no copy of this invoice to credit.',
      });
    }
    await this.supplierBillingService.createIntercompanyCreditNote({
      correctsBillingId: billing.id,
      salesInvoiceId: creditNote.id,
      documentNumber: creditNote.invoiceNumber,
      documentDate: request.creditDate,
      subtotal: creditNote.subtotal,
      taxAmount: creditNote.taxAmount,
      totalAmount: creditNote.totalAmount,
      postedBy: request.userId,
      lines: creditNote.lines.map((line) => {
        if (line.stockTransferItemId === null) {
          throw new BadRequestException({
            label: 'Line Without Transfer Item',
            detail: 'A credited line is not tied to a transfer item.',
          });
        }
        return {
          stockTransferItemId: line.stockTransferItemId,
          inventoryItemId: line.inventoryItemId,
          uomId: line.uomId,
          primaryQty: line.stockQty,
          unitPrice: line.unitPrice,
          taxAmount: line.taxAmount,
          lineTotal: line.taxableValue + line.taxAmount,
        };
      }),
    });
    await this.supplierBillingHoldsService.sync(billing.id, request.receivingCurrencyCode);
    await this.supplierBillingPaymentsService.refreshPaymentStatus(billing.id);
    return creditNote;
  }
}

// What the given quantities of issue lines are worth at their transfer prices, summed per transfer item and rounded
// half up to minor units once per item
export function creditsByItem(
  parts: { stockTransferItemId: string; unitPrice: bigint | null; unitCost: bigint; quantity: Decimal }[],
): TransferItemCredit[] {
  const byItem = new Map<string, { stockQty: Decimal; exact: Decimal }>();
  for (const part of parts) {
    const price = part.unitPrice ?? part.unitCost;
    const current = byItem.get(part.stockTransferItemId) ?? { stockQty: new Decimal(0), exact: new Decimal(0) };
    byItem.set(part.stockTransferItemId, {
      stockQty: current.stockQty.plus(part.quantity),
      exact: current.exact.plus(part.quantity.times(price.toString())),
    });
  }
  return [...byItem].map(([stockTransferItemId, { stockQty, exact }]) => ({
    stockTransferItemId,
    stockQty,
    taxableValue: BigInt(exact.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)),
  }));
}
