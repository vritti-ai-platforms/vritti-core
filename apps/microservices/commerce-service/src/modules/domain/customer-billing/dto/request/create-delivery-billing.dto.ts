import type { Address } from '@vritti/api-sdk/address';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { ExchangeRatio } from '@/db/schema';

// Where a billing comes from: the seller's site, the buyer's party, and the order and delivery it bills
interface DeliveryBillingSource {
  siteId: string;
  legalEntityId: string;
  partyId: string;
  outboundDeliveryId: string;
  invoiceDate: string;
  // What the invoice's currency is worth in the currency of the seller's legal entity
  exchangeRate: ExchangeRatio;
  // The month (1–12) the seller's legal entity starts its fiscal year in, which the invoice is numbered within
  fiscalYearStartMonth: number;
  sellerAddress: Address | null;
  buyerAddress: Address | null;
  createdBy: string | null;
}

export interface B2bBillingLineInput {
  outboundDeliveryItemId: string;
  inventoryItemId: string;
  uomId: string;
  unitQty: string;
  stockQty: string;
  taxableValue: bigint;
}

// A B2B delivery to another of our sites under another tax registration, taxed by the tax engine
export interface CreateB2bBillingInput extends DeliveryBillingSource {
  currencyCode: CurrencyCode;
  buyerSiteId: string;
  buyerLegalEntityId: string;
  sellerRegistrationId: string;
  buyerRegistrationId: string;
  lines: B2bBillingLineInput[];
  // Owed by the buyer from another legal entity under this term by this date; none between sites of one legal entity
  payment: { paymentTermId: string; dueDate: string } | null;
}

export interface ShopBillingLineInput {
  outboundDeliveryItemId: string;
  name: string;
  code: string | null;
  quantity: number;
  unitPrice: bigint;
  taxableValue: bigint;
  taxAmount: bigint;
}

export interface ShopBillingChargeInput {
  name: string;
  // Negative for a discount
  amount: bigint;
}

// What a shop order handed over came to, at the order's own prices and tax, with its charges and discount
export interface CreateShopBillingInput extends DeliveryBillingSource {
  currencyCode: string;
  // The seller's tax registration, or null when the site bills without one
  sellerRegistrationId: string | null;
  buyerLegalName: string;
  lines: ShopBillingLineInput[];
  charges: ShopBillingChargeInput[];
}

export interface CreatedBillingLine {
  outboundDeliveryItemId: string;
  unitPrice: bigint;
  taxableValue: bigint;
  taxAmount: bigint;
}

export interface CreatedBilling {
  id: string;
  invoiceNumber: string;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
  // Each item line as invoiced, in the order given
  lines: CreatedBillingLine[];
}
