import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import { type PurchaseType, PurchaseTypeValues } from './purchases';
import type { SupplierPartyType } from './suppliers';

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
  isSupplierActive: boolean;
  supplierPurchasingBlocked: boolean;
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  paymentTermId: string;
  paymentTermName: string;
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
  orderRelationshipId: string | null;
  orderContactLabel: string | null;
  orderContactName: string | null;
  orderEmailCommunicationId: string | null;
  orderEmail: string | null;
  orderPhoneCommunicationId: string | null;
  orderPhone: string | null;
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

export interface BuyingTermsPayload {
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  paymentTermId: string;
  purchaseType: PurchaseType;
  approvalEnabled: boolean;
  approverUserIds: string[];
  approvalThreshold: CurrencyValue | null;
  qualityCheckEnabled: boolean;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance: CurrencyValue;
  orderRelationshipId: string | null;
  orderEmailCommunicationId: string | null;
  orderPhoneCommunicationId: string | null;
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
  currencyCodes: z
    .array(currencyCodeField, { error: 'Select at least one currency' })
    .min(1, 'Select at least one currency'),
  currencyCode: currencyCodeField,
  paymentTermId: z.uuid('Payment term is required'),
  purchaseType: z.enum(PurchaseTypeValues, { error: 'Purchase type is required' }),
  approvalEnabled: z.boolean(),
  approverUserIds: z.array(z.uuid()),
  approvalThreshold: zodCurrencyField({ optional: true }),
  qualityCheckEnabled: z.boolean(),
  priceTolerancePct: tolerancePctField('Price'),
  estimatedPriceTolerancePct: zodNumericField({ nullable: true, min: 0, minMessage: 'Cannot be negative' }),
  qtyTolerancePct: tolerancePctField('Quantity'),
  amountTolerance: z
    .object({ currency: zodCurrencyCode(), value: z.string() }, { error: 'Amount tolerance is required' })
    .refine((amount) => amount.value !== '', 'Amount tolerance is required')
    .refine((amount) => amount.value === '' || !new Decimal(amount.value).isNegative(), 'Cannot be negative'),
  orderRelationshipId: z.uuid().optional(),
  orderEmailCommunicationId: z.uuid().optional(),
  orderPhoneCommunicationId: z.uuid().optional(),
  incoterms: z.enum(IncotermValues).optional(),
  incotermsPlace: z.string().max(100, 'Place must be at most 100 characters'),
  minOrderValue: zodCurrencyField({ optional: true }),
  confirmationRequired: z.boolean(),
};

// The default currency is one of the order currencies, and approval needs someone to approve
function refineBuyingTerms(
  data: {
    currencyCode: CurrencyCode;
    currencyCodes: CurrencyCode[];
    approvalEnabled: boolean;
    approverUserIds: string[];
  },
  ctx: z.RefinementCtx,
) {
  if (!data.currencyCodes.includes(data.currencyCode)) {
    ctx.addIssue({ code: 'custom', path: ['currencyCode'], message: 'Pick the currency from the order currencies' });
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
// threshold as none (every purchase order), and amounts in the terms' currency
export function toBuyingTermsPayload(data: BuyingTermsFormData): BuyingTermsPayload {
  const inCurrency = (amount: { value: string } | undefined): CurrencyValue | null =>
    amount?.value ? { currency: data.currencyCode, value: amount.value } : null;
  return {
    currencyCode: data.currencyCode,
    currencyCodes: data.currencyCodes,
    paymentTermId: data.paymentTermId,
    purchaseType: data.purchaseType,
    approvalEnabled: data.approvalEnabled,
    approverUserIds: data.approvalEnabled ? data.approverUserIds : [],
    approvalThreshold: data.approvalEnabled ? inCurrency(data.approvalThreshold) : null,
    qualityCheckEnabled: data.qualityCheckEnabled,
    priceTolerancePct: data.priceTolerancePct,
    estimatedPriceTolerancePct: data.estimatedPriceTolerancePct,
    qtyTolerancePct: data.qtyTolerancePct,
    amountTolerance: { currency: data.currencyCode, value: data.amountTolerance.value },
    orderRelationshipId: data.orderRelationshipId ?? null,
    orderEmailCommunicationId: data.orderEmailCommunicationId ?? null,
    orderPhoneCommunicationId: data.orderPhoneCommunicationId ?? null,
    incoterms: data.incoterms ?? null,
    incotermsPlace: data.incoterms && data.incotermsPlace ? data.incotermsPlace : null,
    minOrderValue: inCurrency(data.minOrderValue),
    confirmationRequired: data.confirmationRequired,
  };
}

// The form values a supplier's buying terms start from; a zero threshold reads as none
export function buyingTermsFormValues(terms: SupplierPoEnrollment): BuyingTermsFormData {
  return {
    currencyCodes: terms.currencyCodes,
    currencyCode: terms.currencyCode,
    paymentTermId: terms.paymentTermId,
    purchaseType: terms.purchaseType,
    approvalEnabled: terms.approvalEnabled,
    approverUserIds: terms.approverUserIds,
    approvalThreshold: new Decimal(terms.approvalThreshold.value).isZero() ? undefined : terms.approvalThreshold,
    qualityCheckEnabled: terms.qualityCheckEnabled,
    priceTolerancePct: terms.priceTolerancePct,
    estimatedPriceTolerancePct: terms.estimatedPriceTolerancePct,
    qtyTolerancePct: terms.qtyTolerancePct,
    amountTolerance: terms.amountTolerance,
    orderRelationshipId: terms.orderRelationshipId ?? undefined,
    orderEmailCommunicationId: terms.orderEmailCommunicationId ?? undefined,
    orderPhoneCommunicationId: terms.orderPhoneCommunicationId ?? undefined,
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
