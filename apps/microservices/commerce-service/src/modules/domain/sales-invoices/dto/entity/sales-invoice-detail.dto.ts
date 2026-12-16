import type { Address } from '@vritti/api-sdk/address';
import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  SalesInvoice,
  SalesInvoiceDocumentType,
  SalesInvoiceLine,
  SalesInvoiceLineTax,
  SalesInvoicePayment,
  SalesInvoicePaymentStatus,
  SalesInvoiceSourceType,
  SettlementMethod,
} from '@/db/schema';
import type { CreditNoteRow } from '../../repositories/sales-invoices.repository';

export interface SalesInvoicePlaceOfSupply {
  id: string;
  name: string;
  regionCode: string | null;
}

// The invoice a credit note corrects
export type SalesInvoiceRef = { id: string; invoiceNumber: string; invoiceDate: string };

export type SalesInvoiceDetailRow = SalesInvoice & {
  placeOfSupply: SalesInvoicePlaceOfSupply | null;
  paymentTermName: string | null;
  correctsInvoice: SalesInvoiceRef | null;
};

export type SalesInvoicePaymentDto = {
  dueDate: string;
  paymentTerm: { id: string; name: string };
  status: SalesInvoicePaymentStatus;
  // Its total less its credit notes and payments
  outstanding: CurrencyAmountDto;
};

// What an invoice owed by another legal entity carries beside its lines
export interface SalesInvoiceSettlementFacts {
  creditNotes: CreditNoteRow[];
  payments: SalesInvoicePayment[];
  outstanding: bigint | null;
}

export class SalesCreditNoteSummaryDto {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  totalAmount: CurrencyAmountDto;

  // Shapes one credit note correcting an invoice
  static from(row: CreditNoteRow): SalesCreditNoteSummaryDto {
    const dto = new SalesCreditNoteSummaryDto();
    dto.id = row.id;
    dto.invoiceNumber = row.invoiceNumber;
    dto.invoiceDate = row.invoiceDate;
    dto.sourceType = row.sourceType;
    dto.sourceId = row.sourceId;
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    return dto;
  }
}

export class SalesInvoiceSettlementDto {
  id: string;
  amount: CurrencyAmountDto;
  paymentDate: string;
  method: SettlementMethod;
  reference: string | null;
  createdBy: string;
  createdAt: string;

  // Shapes one payment recorded against an invoice
  static from(row: SalesInvoicePayment, currencyCode: string): SalesInvoiceSettlementDto {
    const dto = new SalesInvoiceSettlementDto();
    dto.id = row.id;
    dto.amount = CurrencyAmountDto.from(row.amount, currencyCode);
    dto.paymentDate = row.paymentDate;
    dto.method = row.method;
    dto.reference = row.reference;
    dto.createdBy = row.createdBy;
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}

export class SalesInvoiceLineTaxDto {
  taxComponentId: string;
  componentCode: string;
  componentName: string;
  rate: string;
  taxableValue: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;

  // Shapes one component's tax on a line, the rate as a plain percentage (2.5)
  static from(
    row: Omit<SalesInvoiceLineTax, 'id' | 'organizationId' | 'salesInvoiceLineId' | 'createdAt'>,
    currencyCode: string,
  ): SalesInvoiceLineTaxDto {
    const dto = new SalesInvoiceLineTaxDto();
    dto.taxComponentId = row.taxComponentId;
    dto.componentCode = row.componentCode;
    dto.componentName = row.componentName;
    dto.rate = new Decimal(row.rate).toString();
    dto.taxableValue = CurrencyAmountDto.from(row.taxableValue, currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, currencyCode);
    return dto;
  }
}

export class SalesInvoiceLineDto {
  id: string;
  lineNumber: number;
  correctsLineId: string | null;
  inventoryItemId: string;
  itemName: string;
  itemSku: string;
  commodityCode: string | null;
  uomId: string;
  uomSymbol: string;
  unitQty: string;
  stockQty: string;
  unitPrice: CurrencyAmountDto;
  taxableValue: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  lineTotal: CurrencyAmountDto;
  taxClassId: string;
  taxes: SalesInvoiceLineTaxDto[];

  // Shapes an invoice line with its tax per component
  static from(row: SalesInvoiceLine, taxes: SalesInvoiceLineTax[], currencyCode: string): SalesInvoiceLineDto {
    const dto = new SalesInvoiceLineDto();
    dto.id = row.id;
    dto.lineNumber = row.lineNumber;
    dto.correctsLineId = row.correctsLineId;
    dto.inventoryItemId = row.inventoryItemId;
    dto.itemName = row.itemName;
    dto.itemSku = row.itemSku;
    dto.commodityCode = row.commodityCode;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.unitQty = new Decimal(row.unitQty).toString();
    dto.stockQty = new Decimal(row.stockQty).toString();
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, currencyCode);
    dto.taxableValue = CurrencyAmountDto.from(row.taxableValue, currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, currencyCode);
    dto.lineTotal = CurrencyAmountDto.from(row.lineTotal, currencyCode);
    dto.taxClassId = row.taxClassId;
    dto.taxes = taxes.map((tax) => SalesInvoiceLineTaxDto.from(tax, currencyCode));
    return dto;
  }
}

export class SalesInvoiceDetailDto {
  id: string;
  legalEntityId: string;
  siteId: string;
  buyerLegalEntityId: string;
  buyerSiteId: string;
  documentType: SalesInvoiceDocumentType;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  correctsInvoice: SalesInvoiceRef | null;
  invoiceNumber: string;
  invoiceDate: string;
  payment: SalesInvoicePaymentDto | null;
  sellerRegistrationId: string;
  sellerRegistrationNumber: string;
  sellerLegalName: string;
  sellerAddress: Address | null;
  buyerRegistrationId: string;
  buyerRegistrationNumber: string;
  buyerLegalName: string;
  buyerAddress: Address | null;
  placeOfSupply: SalesInvoicePlaceOfSupply | null;
  currencyCode: string;
  subtotal: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  totalAmount: CurrencyAmountDto;
  eInvoiceRequired: boolean;
  eInvoiceReference: string | null;
  eInvoiceAckNumber: string | null;
  eInvoiceAckDate: string | null;
  createdBy: string | null;
  createdAt: string;
  lines: SalesInvoiceLineDto[];
  taxSummary: SalesInvoiceLineTaxDto[];
  creditNotes: SalesCreditNoteSummaryDto[];
  settlements: SalesInvoiceSettlementDto[];

  // Shapes an invoice with its lines and their taxes, and its tax totalled per component and rate
  static from(
    row: SalesInvoiceDetailRow,
    lines: SalesInvoiceLine[],
    taxes: SalesInvoiceLineTax[],
    settlement: SalesInvoiceSettlementFacts,
  ): SalesInvoiceDetailDto {
    const dto = new SalesInvoiceDetailDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.buyerLegalEntityId = row.buyerLegalEntityId;
    dto.buyerSiteId = row.buyerSiteId;
    dto.documentType = row.documentType;
    dto.sourceType = row.sourceType;
    dto.sourceId = row.sourceId;
    dto.correctsInvoice = row.correctsInvoice;
    dto.invoiceNumber = row.invoiceNumber;
    dto.invoiceDate = row.invoiceDate;
    dto.payment = paymentOf(row, settlement.outstanding);
    dto.sellerRegistrationId = row.sellerRegistrationId;
    dto.sellerRegistrationNumber = row.sellerRegistrationNumber;
    dto.sellerLegalName = row.sellerLegalName;
    dto.sellerAddress = row.sellerAddress;
    dto.buyerRegistrationId = row.buyerRegistrationId;
    dto.buyerRegistrationNumber = row.buyerRegistrationNumber;
    dto.buyerLegalName = row.buyerLegalName;
    dto.buyerAddress = row.buyerAddress;
    dto.placeOfSupply = row.placeOfSupply;
    dto.currencyCode = row.currencyCode;
    dto.subtotal = CurrencyAmountDto.from(row.subtotal, row.currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, row.currencyCode);
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    dto.eInvoiceRequired = row.eInvoiceRequired;
    dto.eInvoiceReference = row.eInvoiceReference;
    dto.eInvoiceAckNumber = row.eInvoiceAckNumber;
    dto.eInvoiceAckDate = row.eInvoiceAckDate ? row.eInvoiceAckDate.toISOString() : null;
    dto.createdBy = row.createdBy;
    dto.createdAt = row.createdAt.toISOString();
    dto.lines = lines.map((line) =>
      SalesInvoiceLineDto.from(
        line,
        taxes.filter((tax) => tax.salesInvoiceLineId === line.id),
        row.currencyCode,
      ),
    );
    dto.taxSummary = SalesInvoiceDetailDto.summarize(taxes).map((tax) =>
      SalesInvoiceLineTaxDto.from(tax, row.currencyCode),
    );
    dto.creditNotes = settlement.creditNotes.map((creditNote) => SalesCreditNoteSummaryDto.from(creditNote));
    dto.settlements = settlement.payments.map((payment) => SalesInvoiceSettlementDto.from(payment, row.currencyCode));
    return dto;
  }

  // Totals the lines' taxes per component and rate, in the order they first appear
  private static summarize(taxes: SalesInvoiceLineTax[]): SalesInvoiceLineTax[] {
    const byComponentRate = new Map<string, SalesInvoiceLineTax>();
    for (const tax of taxes) {
      const key = `${tax.taxComponentId}:${new Decimal(tax.rate).toString()}`;
      const current = byComponentRate.get(key);
      byComponentRate.set(
        key,
        current
          ? {
              ...current,
              taxableValue: current.taxableValue + tax.taxableValue,
              taxAmount: current.taxAmount + tax.taxAmount,
            }
          : tax,
      );
    }
    return [...byComponentRate.values()];
  }
}

// When an invoice to another legal entity falls due, on what term and how much of it is still owed; none on a credit
// note or an invoice within one legal entity
function paymentOf(row: SalesInvoiceDetailRow, outstanding: bigint | null): SalesInvoicePaymentDto | null {
  if (
    row.dueDate === null ||
    row.paymentTermId === null ||
    row.paymentTermName === null ||
    row.paymentStatus === null ||
    outstanding === null
  ) {
    return null;
  }
  return {
    dueDate: row.dueDate,
    paymentTerm: { id: row.paymentTermId, name: row.paymentTermName },
    status: row.paymentStatus,
    outstanding: CurrencyAmountDto.from(outstanding, row.currencyCode),
  };
}
