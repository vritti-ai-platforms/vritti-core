import type { Address } from '@vritti/quantum-ui/address';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import { type OrderContactPayload, orderContactShape } from './order-contacts';
import { type PurchaseType, PurchaseTypeValues } from './purchases';
import type { SupplierPartyType, SupplyingSite } from './suppliers';

export const IncotermValues = {
  EXW: 'EXW',
  FCA: 'FCA',
  CPT: 'CPT',
  CIP: 'CIP',
  DAP: 'DAP',
  DPU: 'DPU',
  DDP: 'DDP',
  FAS: 'FAS',
  FOB: 'FOB',
  CFR: 'CFR',
  CIF: 'CIF',
} as const;

export type Incoterm = (typeof IncotermValues)[keyof typeof IncotermValues];

export const INCOTERM_OPTIONS: { value: Incoterm; label: string }[] = [
  { value: IncotermValues.EXW, label: 'EXW — Ex Works' },
  { value: IncotermValues.FCA, label: 'FCA — Free Carrier' },
  { value: IncotermValues.CPT, label: 'CPT — Carriage Paid To' },
  { value: IncotermValues.CIP, label: 'CIP — Carriage and Insurance Paid To' },
  { value: IncotermValues.DAP, label: 'DAP — Delivered at Place' },
  { value: IncotermValues.DPU, label: 'DPU — Delivered at Place Unloaded' },
  { value: IncotermValues.DDP, label: 'DDP — Delivered Duty Paid' },
  { value: IncotermValues.FAS, label: 'FAS — Free Alongside Ship' },
  { value: IncotermValues.FOB, label: 'FOB — Free on Board' },
  { value: IncotermValues.CFR, label: 'CFR — Cost and Freight' },
  { value: IncotermValues.CIF, label: 'CIF — Cost, Insurance and Freight' },
];

// How many rows each tab of a supplier's page in the purchasing organization lists
export interface SupplierPoEnrollmentCounts {
  itemCount: number;
  priceCount: number;
  sourcingRuleCount: number;
  quotationCount: number;
}

export interface SupplierPoEnrollment {
  id: string;
  supplierId: string;
  purchasingOrganizationId: string;
  // Named only where the reader is not the purchasing organization itself
  purchasingOrganizationName?: string;
  supplierCode: string;
  partyId: string;
  partyName: string;
  partyType: SupplierPartyType;
  // The site of ours an internal supplier is; it is always bought from by stock transfer, with no payment term
  supplyingSiteId: string | null;
  supplyingSite: SupplyingSite | null;
  isSupplierActive: boolean;
  supplierPurchasingBlocked: boolean;
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  paymentTermId: string | null;
  paymentTermName: string | null;
  purchaseType: PurchaseType;
  approvalEnabled: boolean;
  approverUserIds: string[];
  approverNames: string[];
  approvalThreshold: CurrencyValue;
  qualityCheckEnabled: boolean;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance: CurrencyValue;
  orderPersonId: string | null;
  orderContactLabel: string | null;
  orderContactName: string | null;
  orderEmailCommunicationId: string | null;
  orderEmail: string | null;
  orderPhoneCommunicationId: string | null;
  orderPhone: string | null;
  orderAddressId: string | null;
  orderAddress: Address | null;
  incoterms: Incoterm | null;
  incotermsPlace: string | null;
  minOrderValue: CurrencyValue | null;
  confirmationRequired: boolean;
  purchasingBlocked: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SupplierPoEnrollmentsTableResponse = TableResponse<SupplierPoEnrollment>;

export interface CreatedSupplierPoEnrollment {
  id: string;
}

export interface BuyingTermsPayload extends OrderContactPayload {
  // Left out for a stock transfer, which is kept in the supplying site's legal entity's currency
  currencyCode?: CurrencyCode;
  currencyCodes?: CurrencyCode[];
  // None for a stock transfer
  paymentTermId: string | null;
  purchaseType: PurchaseType;
  approvalEnabled: boolean;
  approverUserIds: string[];
  approvalThreshold: CurrencyValue | null;
  qualityCheckEnabled: boolean;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance?: CurrencyValue;
  incoterms: Incoterm | null;
  incotermsPlace: string | null;
  minOrderValue: CurrencyValue | null;
  confirmationRequired: boolean;
}

export interface CreateSupplierPoEnrollmentPayload extends BuyingTermsPayload {
  supplierId: string;
  purchasingBlocked: boolean;
  isActive: boolean;
}

export interface CreateOrgSupplierPoEnrollmentPayload extends BuyingTermsPayload {
  purchasingOrganizationId: string;
  purchasingBlocked: boolean;
  isActive: boolean;
}

export interface CreateOrgSupplierPoEnrollmentVars {
  supplierId: string;
  data: CreateOrgSupplierPoEnrollmentPayload;
}

export interface UpdateOrgSupplierPoEnrollmentVars {
  supplierId: string;
  purchasingOrganizationId: string;
  data: BuyingTermsPayload;
}

export interface SetOrgSupplierPoEnrollmentActiveVars {
  supplierId: string;
  purchasingOrganizationId: string;
  isActive: boolean;
}

export interface SetOrgSupplierPoEnrollmentBlockedVars {
  supplierId: string;
  purchasingOrganizationId: string;
  purchasingBlocked: boolean;
}

export interface UpdateSupplierPoEnrollmentVars {
  supplierId: string;
  data: BuyingTermsPayload;
}

export interface SetSupplierPoEnrollmentActiveVars {
  supplierId: string;
  isActive: boolean;
}

export interface SetSupplierPoEnrollmentBlockedVars {
  supplierId: string;
  purchasingBlocked: boolean;
}

const currencyCodeField = zodCurrencyCode('Currency is required');

// A tolerance percentage — zero or more
function tolerancePctField(label: string) {
  return zodNumericField({ required: `${label} tolerance is required`, min: 0, minMessage: 'Cannot be negative' });
}

const buyingTermsFields = {
  currencyCodes: z.array(currencyCodeField),
  currencyCode: currencyCodeField.optional(),
  paymentTermId: z.uuid('Payment term is required').optional(),
  purchaseType: z.enum(PurchaseTypeValues, { error: 'Purchase type is required' }),
  approvalEnabled: z.boolean(),
  approverUserIds: z.array(z.uuid()),
  approvalThreshold: zodCurrencyField({ optional: true }),
  qualityCheckEnabled: z.boolean(),
  priceTolerancePct: tolerancePctField('Price'),
  estimatedPriceTolerancePct: zodNumericField({ nullable: true, min: 0, minMessage: 'Cannot be negative' }),
  qtyTolerancePct: tolerancePctField('Quantity'),
  amountTolerance: z
    .object({ currency: zodCurrencyCode(), value: z.string() })
    .refine((amount) => amount.value !== '', 'Amount tolerance is required')
    .refine((amount) => amount.value === '' || !new Decimal(amount.value).isNegative(), 'Cannot be negative')
    .optional(),
  ...orderContactShape,
  incoterms: z.enum(IncotermValues).optional(),
  incotermsPlace: z.string().max(100, 'Place must be at most 100 characters'),
  minOrderValue: zodCurrencyField({ optional: true }),
  confirmationRequired: z.boolean(),
};

// Every purchase type but a stock transfer names its currencies, the default one among them, its amount tolerance and
// its payment term; a stock transfer names none, being kept in the supplying site's legal entity's currency. Approval
// needs someone to approve
function refineBuyingTerms(
  data: {
    currencyCode?: CurrencyCode;
    currencyCodes: CurrencyCode[];
    paymentTermId?: string;
    purchaseType: PurchaseType;
    approvalEnabled: boolean;
    approverUserIds: string[];
    amountTolerance?: CurrencyValue;
  },
  ctx: z.RefinementCtx,
) {
  if (data.purchaseType !== PurchaseTypeValues.STOCK_TRANSFER) {
    if (!data.paymentTermId) {
      ctx.addIssue({ code: 'custom', path: ['paymentTermId'], message: 'Payment term is required' });
    }
    if (data.currencyCodes.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['currencyCodes'], message: 'Select at least one currency' });
    }
    if (!data.currencyCode) {
      ctx.addIssue({ code: 'custom', path: ['currencyCode'], message: 'Currency is required' });
    } else if (!data.currencyCodes.includes(data.currencyCode)) {
      ctx.addIssue({ code: 'custom', path: ['currencyCode'], message: 'Pick the currency from the order currencies' });
    }
    if (!data.amountTolerance) {
      ctx.addIssue({ code: 'custom', path: ['amountTolerance'], message: 'Amount tolerance is required' });
    }
  }
  if (data.approvalEnabled && data.approverUserIds.length === 0) {
    ctx.addIssue({ code: 'custom', path: ['approverUserIds'], message: 'Pick at least one approver' });
  }
}

export const buyingTermsSchema = z.object(buyingTermsFields).superRefine(refineBuyingTerms);

export const createSupplierPoEnrollmentSchema = z
  .object({
    supplierId: z.uuid('Supplier is required'),
    ...buyingTermsFields,
    purchasingBlocked: z.boolean(),
    isActive: z.boolean(),
  })
  .superRefine(refineBuyingTerms);

export type BuyingTermsFormData = z.infer<typeof buyingTermsSchema>;
export type CreateSupplierPoEnrollmentFormData = z.infer<typeof createSupplierPoEnrollmentSchema>;

export const createOrgSupplierPoEnrollmentSchema = z
  .object({
    purchasingOrganizationId: z.uuid('Purchasing organization is required'),
    ...buyingTermsFields,
    purchasingBlocked: z.boolean(),
    isActive: z.boolean(),
  })
  .superRefine(refineBuyingTerms);

export type CreateOrgSupplierPoEnrollmentFormData = z.infer<typeof createOrgSupplierPoEnrollmentSchema>;

// The buying terms a form holds, as the server takes them: approvers and a threshold only while approval is on, no
// threshold as none (every purchase order), and amounts in the terms' currency; a stock transfer sends no currencies or
// amounts, the server keeping it in the supplying site's legal entity's currency
export function toBuyingTermsPayload(data: BuyingTermsFormData): BuyingTermsPayload {
  const shared = {
    purchaseType: data.purchaseType,
    approvalEnabled: data.approvalEnabled,
    approverUserIds: data.approvalEnabled ? data.approverUserIds : [],
    qualityCheckEnabled: data.qualityCheckEnabled,
    priceTolerancePct: data.priceTolerancePct,
    estimatedPriceTolerancePct: data.estimatedPriceTolerancePct,
    qtyTolerancePct: data.qtyTolerancePct,
    orderPersonId: data.orderPersonId ?? null,
    orderEmailCommunicationId: data.orderEmailCommunicationId ?? null,
    orderPhoneCommunicationId: data.orderPhoneCommunicationId ?? null,
    orderAddressId: data.orderAddressId ?? null,
    incoterms: data.incoterms ?? null,
    incotermsPlace: data.incoterms && data.incotermsPlace ? data.incotermsPlace : null,
    confirmationRequired: data.confirmationRequired,
  };
  const { currencyCode, amountTolerance } = data;
  if (data.purchaseType === PurchaseTypeValues.STOCK_TRANSFER || !currencyCode || !amountTolerance) {
    return { ...shared, paymentTermId: null, approvalThreshold: null, minOrderValue: null };
  }
  const inCurrency = (amount: { value: string } | undefined): CurrencyValue | null =>
    amount?.value ? { currency: currencyCode, value: amount.value } : null;
  return {
    ...shared,
    currencyCode,
    currencyCodes: data.currencyCodes,
    paymentTermId: data.paymentTermId ?? null,
    approvalThreshold: data.approvalEnabled ? inCurrency(data.approvalThreshold) : null,
    amountTolerance: { currency: currencyCode, value: amountTolerance.value },
    minOrderValue: inCurrency(data.minOrderValue),
  };
}

// The form values a supplier's buying terms start from; a zero threshold reads as none
export function buyingTermsFormValues(terms: SupplierPoEnrollment): BuyingTermsFormData {
  return {
    currencyCodes: terms.currencyCodes,
    currencyCode: terms.currencyCode,
    paymentTermId: terms.paymentTermId ?? undefined,
    purchaseType: terms.purchaseType,
    approvalEnabled: terms.approvalEnabled,
    approverUserIds: terms.approverUserIds,
    approvalThreshold: new Decimal(terms.approvalThreshold.value).isZero() ? undefined : terms.approvalThreshold,
    qualityCheckEnabled: terms.qualityCheckEnabled,
    priceTolerancePct: terms.priceTolerancePct,
    estimatedPriceTolerancePct: terms.estimatedPriceTolerancePct,
    qtyTolerancePct: terms.qtyTolerancePct,
    amountTolerance: terms.amountTolerance,
    orderPersonId: terms.orderPersonId ?? undefined,
    orderEmailCommunicationId: terms.orderEmailCommunicationId ?? undefined,
    orderPhoneCommunicationId: terms.orderPhoneCommunicationId ?? undefined,
    orderAddressId: terms.orderAddressId ?? undefined,
    incoterms: terms.incoterms ?? undefined,
    incotermsPlace: terms.incotermsPlace ?? '',
    minOrderValue: terms.minOrderValue ?? undefined,
    confirmationRequired: terms.confirmationRequired,
  };
}

export type PurchasingOrganizationSelectSource = 'id' | 'name' | 'code';

export type PurchasingOrganizationSelectSort = 'name' | 'code';

// The purchasing organizations select's modes, matching the server's: notEnrolledForSupplier leaves out those a supplier
// is already enrolled in
export const PurchasingOrganizationPickerModeValues = {
  PLAIN: 'plain',
  NOT_ENROLLED_FOR_SUPPLIER: 'notEnrolledForSupplier',
} as const;
