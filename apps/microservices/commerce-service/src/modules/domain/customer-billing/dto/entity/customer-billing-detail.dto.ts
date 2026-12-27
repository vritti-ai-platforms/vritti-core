import type { Address } from '@vritti/api-sdk/address';
import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  CustomerBilling,
  CustomerBillingDocumentType,
  CustomerBillingLine,
  CustomerBillingLineTax,
  CustomerBillingLineType,
  CustomerBillingPayment,
  CustomerBillingPaymentStatus,
  ExchangeRatio,
  SettlementMethod,
} from '@/db/schema';
import type { CreditNoteRow } from '../../repositories/customer-billing.repository';

export interface CustomerBillingPlaceOfSupply {
  id: string;
  name: string;
  regionCode: string | null;
}

// The invoice a credit note corrects
export type CustomerBillingRef = { id: string; invoiceNumber: string; invoiceDate: string };

// The delivery an invoice bills and the orders it carried, the order numbers as far as the reader can read them
export type CustomerBillingSource = { deliveryNumber: string; orderNumbers: string[] };

export type CustomerBillingDetailRow = CustomerBilling & {
  source: CustomerBillingSource | null;
  placeOfSupply: CustomerBillingPlaceOfSupply | null;
  paymentTermName: string | null;
  correctsInvoice: CustomerBillingRef | null;
};

export type CustomerBillingPaymentDto = {
  dueDate: string;
  paymentTerm: { id: string; name: string };
  status: CustomerBillingPaymentStatus;
  // Its total less its credit notes and payments
  outstanding: CurrencyAmountDto;
};

// What an invoice owed by another legal entity carries beside its lines
export interface CustomerBillingSettlementFacts {
  creditNotes: CreditNoteRow[];
  payments: CustomerBillingPayment[];
  outstanding: bigint | null;
}

export class SalesCreditNoteSummaryDto {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  outboundDeliveryId: string;
  totalAmount: CurrencyAmountDto;

  // Shapes one credit note correcting an invoice
  static from(row: CreditNoteRow): SalesCreditNoteSummaryDto {
    const dto = new SalesCreditNoteSummaryDto();
    dto.id = row.id;
    dto.invoiceNumber = row.invoiceNumber;
    dto.invoiceDate = row.invoiceDate;
    dto.outboundDeliveryId = row.outboundDeliveryId;
    dto.totalAmount = CurrencyAmountDto.from(row.totalAmount, row.currencyCode);
    return dto;
  }
}

export class CustomerBillingSettlementDto {
  id: string;
  amount: CurrencyAmountDto;
  paymentDate: string;
  method: SettlementMethod;
  reference: string | null;
  createdBy: string;
  createdAt: string;

  // Shapes one payment recorded against an invoice
  static from(row: CustomerBillingPayment, currencyCode: string): CustomerBillingSettlementDto {
    const dto = new CustomerBillingSettlementDto();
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

export class CustomerBillingLineTaxDto {
  taxComponentId: string;
  componentCode: string;
  componentName: string;
  rate: string;
  taxableValue: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;

  // Shapes one component's tax on a line, the rate as a plain percentage (2.5)
  static from(
    row: Omit<CustomerBillingLineTax, 'id' | 'organizationId' | 'customerBillingLineId' | 'createdAt'>,
    currencyCode: string,
  ): CustomerBillingLineTaxDto {
    const dto = new CustomerBillingLineTaxDto();
    dto.taxComponentId = row.taxComponentId;
    dto.componentCode = row.componentCode;
    dto.componentName = row.componentName;
    dto.rate = new Decimal(row.rate).toString();
    dto.taxableValue = CurrencyAmountDto.from(row.taxableValue, currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, currencyCode);
    return dto;
  }
}

export class CustomerBillingLineDto {
  id: string;
  lineNumber: number;
  correctsLineId: string | null;
  lineType: CustomerBillingLineType;
  outboundDeliveryItemId: string | null;
  // The stocked item, its unit and its quantity in the stock unit on a line of a B2B order; null on a shop order's line,
  // which is an offering, and on a charge
  inventoryItemId: string | null;
  itemName: string;
  itemSku: string | null;
  commodityCode: string | null;
  uomId: string | null;
  uomSymbol: string | null;
  unitQty: string;
  stockQty: string | null;
  unitPrice: CurrencyAmountDto;
  taxableValue: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  lineTotal: CurrencyAmountDto;
  taxClassId: string | null;
  taxes: CustomerBillingLineTaxDto[];

  // Shapes an invoice line with its tax per component
  static from(row: CustomerBillingLine, taxes: CustomerBillingLineTax[], currencyCode: string): CustomerBillingLineDto {
    const dto = new CustomerBillingLineDto();
    dto.id = row.id;
    dto.lineNumber = row.lineNumber;
    dto.correctsLineId = row.correctsLineId;
    dto.lineType = row.lineType;
    dto.outboundDeliveryItemId = row.outboundDeliveryItemId;
    dto.inventoryItemId = row.inventoryItemId;
    dto.itemName = row.itemName;
    dto.itemSku = row.itemSku;
    dto.commodityCode = row.commodityCode;
    dto.uomId = row.uomId;
    dto.uomSymbol = row.uomSymbol;
    dto.unitQty = new Decimal(row.unitQty).toString();
    dto.stockQty = row.stockQty === null ? null : new Decimal(row.stockQty).toString();
    dto.unitPrice = CurrencyAmountDto.from(row.unitPrice, currencyCode);
    dto.taxableValue = CurrencyAmountDto.from(row.taxableValue, currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(row.taxAmount, currencyCode);
    dto.lineTotal = CurrencyAmountDto.from(row.lineTotal, currencyCode);
    dto.taxClassId = row.taxClassId;
    dto.taxes = taxes.map((tax) => CustomerBillingLineTaxDto.from(tax, currencyCode));
    return dto;
  }
}

export class CustomerBillingDetailDto {
  id: string;
  legalEntityId: string;
  siteId: string;
  // The site and legal entity of ours billed; null for a customer
  buyerLegalEntityId: string | null;
  buyerSiteId: string | null;
  documentType: CustomerBillingDocumentType;
  partyId: string;
  outboundDeliveryId: string;
  // The delivery billed and the orders it carried
  source: CustomerBillingSource | null;
  correctsInvoice: CustomerBillingRef | null;
  invoiceNumber: string;
  invoiceDate: string;
  payment: CustomerBillingPaymentDto | null;
  // Null where the side is not tax-registered
  sellerRegistrationId: string | null;
  sellerRegistrationNumber: string | null;
  sellerLegalName: string;
  sellerAddress: Address | null;
  buyerRegistrationId: string | null;
  buyerRegistrationNumber: string | null;
  buyerLegalName: string;
  buyerAddress: Address | null;
  placeOfSupply: CustomerBillingPlaceOfSupply | null;
  currencyCode: string;
  // What the invoice's currency is worth in the currency of the seller's legal entity
  exchangeRate: ExchangeRatio;
  subtotal: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  totalAmount: CurrencyAmountDto;
  eInvoiceRequired: boolean;
  eInvoiceReference: string | null;
  eInvoiceAckNumber: string | null;
  eInvoiceAckDate: string | null;
  createdBy: string | null;
  createdAt: string;
  lines: CustomerBillingLineDto[];
  taxSummary: CustomerBillingLineTaxDto[];
  creditNotes: SalesCreditNoteSummaryDto[];
  settlements: CustomerBillingSettlementDto[];

  // Shapes an invoice with its lines and their taxes, and its tax totalled per component and rate
  static from(
    row: CustomerBillingDetailRow,
    lines: CustomerBillingLine[],
    taxes: CustomerBillingLineTax[],
    settlement: CustomerBillingSettlementFacts,
  ): CustomerBillingDetailDto {
    const dto = new CustomerBillingDetailDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.buyerLegalEntityId = row.buyerLegalEntityId;
    dto.buyerSiteId = row.buyerSiteId;
    dto.documentType = row.documentType;
    dto.partyId = row.partyId;
    dto.outboundDeliveryId = row.outboundDeliveryId;
    dto.source = row.source;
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
    dto.exchangeRate = row.exchangeRate;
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
      CustomerBillingLineDto.from(
        line,
        taxes.filter((tax) => tax.customerBillingLineId === line.id),
        row.currencyCode,
      ),
    );
    dto.taxSummary = CustomerBillingDetailDto.summarize(taxes).map((tax) =>
      CustomerBillingLineTaxDto.from(tax, row.currencyCode),
    );
    dto.creditNotes = settlement.creditNotes.map((creditNote) => SalesCreditNoteSummaryDto.from(creditNote));
    dto.settlements = settlement.payments.map((payment) =>
      CustomerBillingSettlementDto.from(payment, row.currencyCode),
    );
    return dto;
  }

  // Totals the lines' taxes per component and rate, in the order they first appear
  private static summarize(taxes: CustomerBillingLineTax[]): CustomerBillingLineTax[] {
    const byComponentRate = new Map<string, CustomerBillingLineTax>();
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
function paymentOf(row: CustomerBillingDetailRow, outstanding: bigint | null): CustomerBillingPaymentDto | null {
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
