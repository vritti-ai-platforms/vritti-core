import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  CustomerBillingDocumentTypeValues,
  type CustomerBillingLine,
  type CustomerBillingLineTax,
  type NewCustomerBillingLineTax,
} from '@/db/schema';
import type {
  CreatedSalesCreditNote,
  CreatedSalesCreditNoteLine,
  CreateSalesCreditNoteInput,
  SalesCreditNoteLineInput,
} from '../dto/request/create-sales-credit-note.dto';
import { CustomerBillingDomainRepository } from '../repositories/customer-billing.repository';
import { CustomerBillingLinesDomainRepository } from '../repositories/customer-billing-lines.repository';
import { CustomerBillingPaymentsDomainService } from './customer-billing-payments.service';
import { InvoiceNumbersDomainService } from './invoice-numbers.service';

type CreditedComponent = Omit<NewCustomerBillingLineTax, 'customerBillingLineId'>;

// One line of a credit note as worked out from the invoice line it corrects
export type CreditedLine = CreatedSalesCreditNoteLine & {
  original: CustomerBillingLine;
  unitQty: string;
  taxes: CreditedComponent[];
};

@Injectable()
export class SalesCreditNotesDomainService {
  private readonly logger = new Logger(SalesCreditNotesDomainService.name);

  constructor(
    private readonly repository: CustomerBillingDomainRepository,
    private readonly linesRepository: CustomerBillingLinesDomainRepository,
    private readonly invoiceNumbers: InvoiceNumbersDomainService,
    private readonly paymentsService: CustomerBillingPaymentsDomainService,
  ) {}

  // Raises the seller's credit note taking part of an invoice back, in the caller's transaction: each line at the value
  // given and its tax in the invoice's own proportion, the last of a line taking exactly what is left of its tax;
  // numbered in the seller registration's credit note series, and what the buyer owes on the invoice drops by it
  async create(input: CreateSalesCreditNoteInput): Promise<CreatedSalesCreditNote> {
    const invoice = await this.repository.findById(input.correctsInvoiceId);
    if (!invoice) throw new NotFoundException('Customer invoice not found.');
    if (invoice.documentType !== CustomerBillingDocumentTypeValues.INVOICE) {
      throw new BadRequestException({
        label: 'Not an Invoice',
        detail: `${invoice.invoiceNumber} is a credit note; only an invoice is credited.`,
      });
    }
    if (input.creditDate < invoice.invoiceDate) {
      throw new BadRequestException({
        label: 'Credit Before Invoice',
        detail: `A credit note can't be dated before its invoice ${invoice.invoiceNumber} (${invoice.invoiceDate}).`,
      });
    }
    if (input.lines.length === 0) {
      throw new BadRequestException({ label: 'No Lines', detail: 'A credit note needs at least one line.' });
    }
    const invoiceLines = await this.linesRepository.findByInvoice(invoice.id);
    const correcting = await this.linesRepository.findCorrecting(invoiceLines.map((line) => line.id));
    const [invoiceTaxes, correctingTaxes] = await Promise.all([
      this.linesRepository.findTaxesByInvoice(invoice.id),
      correcting.length > 0
        ? this.linesRepository.findTaxesOfLines(correcting.map((line) => line.id))
        : Promise.resolve([]),
    ]);
    const seen = new Set<string>();
    const lines = input.lines.map((line, index) => {
      const original = invoiceLines.find((candidate) => candidate.id === line.correctsLineId);
      if (!original || seen.has(original.id)) {
        throw new BadRequestException({
          label: original ? 'Line Listed Twice' : 'Line Not on Invoice',
          detail: original
            ? `Line ${original.lineNumber} of ${invoice.invoiceNumber} is listed twice.`
            : `This line isn't on ${invoice.invoiceNumber}.`,
          errors: [
            { field: `lines.${index}.correctsLineId`, message: original ? 'Listed twice' : 'Not on the invoice' },
          ],
        });
      }
      seen.add(original.id);
      const already = correcting.filter((candidate) => candidate.correctsLineId === original.id);
      return creditLine(
        line,
        index,
        original,
        invoiceTaxes.filter((tax) => tax.customerBillingLineId === original.id),
        already,
        correctingTaxes.filter((tax) => already.some((candidate) => candidate.id === tax.customerBillingLineId)),
      );
    });

    const subtotal = lines.reduce((sum, line) => sum + line.taxableValue, 0n);
    const taxAmount = lines.reduce((sum, line) => sum + line.taxAmount, 0n);
    const totalAmount = subtotal + taxAmount;

    return this.repository.transaction(async () => {
      const invoiceNumber = await this.invoiceNumbers.next({
        sellerRegistrationId: invoice.sellerRegistrationId,
        siteId: invoice.siteId,
        fiscalYearStartMonth: input.fiscalYearStartMonth,
        documentType: CustomerBillingDocumentTypeValues.CREDIT_NOTE,
        invoiceDate: input.creditDate,
      });
      const creditNote = await this.repository.create({
        legalEntityId: invoice.legalEntityId,
        siteId: invoice.siteId,
        documentType: CustomerBillingDocumentTypeValues.CREDIT_NOTE,
        partyId: invoice.partyId,
        outboundDeliveryId: invoice.outboundDeliveryId,
        correctsInvoiceId: invoice.id,
        invoiceNumber,
        invoiceDate: input.creditDate,
        sellerRegistrationId: invoice.sellerRegistrationId,
        buyerRegistrationId: invoice.buyerRegistrationId,
        buyerSiteId: invoice.buyerSiteId,
        buyerLegalEntityId: invoice.buyerLegalEntityId,
        placeOfSupplyJurisdictionId: invoice.placeOfSupplyJurisdictionId,
        sellerRegistrationNumber: invoice.sellerRegistrationNumber,
        sellerLegalName: invoice.sellerLegalName,
        sellerAddress: invoice.sellerAddress,
        buyerRegistrationNumber: invoice.buyerRegistrationNumber,
        buyerLegalName: invoice.buyerLegalName,
        buyerAddress: invoice.buyerAddress,
        currencyCode: invoice.currencyCode,
        exchangeRate: invoice.exchangeRate,
        subtotal,
        taxAmount,
        totalAmount,
        eInvoiceRequired: invoice.eInvoiceRequired,
        createdBy: input.createdBy,
      });
      const created = await this.linesRepository.createMany(
        lines.map((line, index) => ({
          customerBillingId: creditNote.id,
          lineNumber: index + 1,
          correctsLineId: line.original.id,
          outboundDeliveryItemId: line.original.outboundDeliveryItemId,
          inventoryItemId: line.original.inventoryItemId,
          itemName: line.original.itemName,
          itemSku: line.original.itemSku,
          commodityCode: line.original.commodityCode,
          uomId: line.original.uomId,
          uomSymbol: line.original.uomSymbol,
          unitQty: line.unitQty,
          stockQty: line.stockQty,
          unitPrice: line.unitPrice,
          taxableValue: line.taxableValue,
          taxAmount: line.taxAmount,
          lineTotal: line.taxableValue + line.taxAmount,
          taxClassId: line.original.taxClassId,
          taxGroupId: line.original.taxGroupId,
        })),
      );
      const lineIds = new Map(created.map((line) => [line.lineNumber, line.id]));
      await this.linesRepository.createTaxes(
        lines.flatMap((line, index) =>
          line.taxes.map((tax) => ({ ...tax, customerBillingLineId: lineIds.get(index + 1) as string })),
        ),
      );
      if (invoice.paymentStatus !== null) await this.paymentsService.refreshPaymentStatus(invoice.id);
      this.logger.log(`Raised credit note ${invoiceNumber} on customer invoice ${invoice.invoiceNumber}`);
      return {
        id: creditNote.id,
        invoiceNumber,
        subtotal,
        taxAmount,
        totalAmount,
        lines: lines.map(({ original: _original, unitQty: _unitQty, taxes: _taxes, ...line }) => line),
      };
    });
  }
}

// Works out one credit note line from the invoice line it corrects and the credit notes already raised on it: never
// more than is left of its quantity or value; each tax component in the line's proportion, rounded half up, and all
// that is left of it once the line is credited in full
export function creditLine(
  line: SalesCreditNoteLineInput,
  index: number,
  original: CustomerBillingLine,
  originalTaxes: CustomerBillingLineTax[],
  already: CustomerBillingLine[],
  alreadyTaxes: CustomerBillingLineTax[],
): CreditedLine {
  const field = `lines.${index}`;
  const { stockQty: originalStockQty, inventoryItemId, uomId } = original;
  if (originalStockQty === null || inventoryItemId === null || uomId === null) {
    throw new BadRequestException({
      label: 'Not a Stocked Line',
      detail: `"${original.itemName}" isn't a stocked item's line, so it isn't credited by quantity.`,
      errors: [{ field, message: 'Not a stocked line' }],
    });
  }
  const stockQty = new Decimal(line.stockQty);
  if (stockQty.lte(0) || line.taxableValue < 0n) {
    throw new BadRequestException({
      label: 'Invalid Credit Line',
      detail: `Line ${index + 1} needs a quantity above zero and a value of zero or more.`,
      errors: [{ field, message: 'Invalid quantity or value' }],
    });
  }
  const remainingQty = already.reduce(
    (left, credited) => (credited.stockQty === null ? left : left.minus(credited.stockQty)),
    new Decimal(originalStockQty),
  );
  const remainingValue = already.reduce((left, credited) => left - credited.taxableValue, original.taxableValue);
  if (stockQty.gt(remainingQty) || line.taxableValue > remainingValue) {
    throw new BadRequestException({
      label: 'More Than Invoiced',
      detail: `Only ${remainingQty.toString()} ${original.uomSymbol} of "${original.itemName}" is left to credit on this invoice.`,
      errors: [{ field: `${field}.stockQty`, message: `At most ${remainingQty.toString()}` }],
    });
  }
  const full = stockQty.eq(remainingQty);
  const taxes = originalTaxes.map((tax): CreditedComponent => {
    const left = alreadyTaxes
      .filter((credited) => credited.taxComponentId === tax.taxComponentId)
      .reduce((sum, credited) => sum - credited.taxAmount, tax.taxAmount);
    const share =
      original.taxableValue === 0n
        ? 0n
        : BigInt(
            new Decimal(tax.taxAmount.toString())
              .times(line.taxableValue.toString())
              .div(original.taxableValue.toString())
              .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
              .toFixed(0),
          );
    return {
      taxComponentId: tax.taxComponentId,
      componentCode: tax.componentCode,
      componentName: tax.componentName,
      rate: tax.rate,
      taxableValue: line.taxableValue,
      taxAmount: full || share > left ? left : share,
    };
  });
  const unitQty = stockQty.times(original.unitQty).div(originalStockQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
  return {
    original,
    correctsLineId: original.id,
    inventoryItemId,
    uomId,
    stockQty: stockQty.toString(),
    unitQty: unitQty.toString(),
    unitPrice: BigInt(
      new Decimal(line.taxableValue.toString()).div(unitQty).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
    ),
    taxableValue: line.taxableValue,
    taxAmount: taxes.reduce((sum, tax) => sum + tax.taxAmount, 0n),
    taxes,
  };
}
