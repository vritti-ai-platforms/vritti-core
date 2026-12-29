import type { Address } from '@vritti/quantum-ui/address';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import Decimal from '@vritti/quantum-ui/decimal';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import { type OrderContactPayload, orderContactShape } from './order-contacts';
import {
  type DeliveryAndInvoiceControls,
  deliveryAndInvoiceFields,
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseControls,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseOrdering,
  PurchaseOrderingValues,
} from './purchase-controls';
import type { PurchaseFlowStep } from './purchases';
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

export interface SupplierPoEnrollment extends PurchaseControls, DeliveryAndInvoiceControls {
  id: string;
  supplierId: string;
  purchasingOrganizationId: string;
  // Named only where the reader is not the purchasing organization itself
  purchasingOrganizationName?: string;
  supplierCode: string;
  partyId: string;
  partyName: string;
  partyType: SupplierPartyType;
  // The site of ours an internal supplier is; it moves stock and follows none of the three settings
  supplyingSiteId: string | null;
  supplyingSite: SupplyingSite | null;
  isSupplierActive: boolean;
  supplierPurchasingBlocked: boolean;
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  paymentTermId: string;
  paymentTermName: string;
  // The documents buying from the supplier goes through, in order
  flowSteps: PurchaseFlowStep[];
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
  purchasingBlocked: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type SupplierPoEnrollmentsTableResponse = TableResponse<SupplierPoEnrollment>;

export interface CreatedSupplierPoEnrollment {
  id: string;
}

export interface BuyingTermsPayload extends OrderContactPayload, Partial<DeliveryAndInvoiceControls> {
  // Left out for one of our own sites, which is kept in the supplying site's legal entity's currency
  currencyCode?: CurrencyCode;
  currencyCodes?: CurrencyCode[];
  paymentTermId: string;
  // The three settings, left out for one of our own sites
  confirmation?: PurchaseConfirmation;
  invoicing?: PurchaseInvoicing;
  ordering?: PurchaseOrdering;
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
  paymentTermId: z.uuid('Payment term is required'),
  // Whether the supplier is one of our own sites, set by the form and never shown
  fromOwnSite: z.boolean(),
  confirmation: z.enum(PurchaseConfirmationValues),
  invoicing: z.enum(PurchaseInvoicingValues),
  ordering: z.enum(PurchaseOrderingValues),
  ...deliveryAndInvoiceFields,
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
};

// An outside supplier names its currencies, the default one among them, and its amount tolerance, and goods that arrive
// with no order have nothing to confirm; one of our own sites names none, being kept in its legal entity's currency.
// Approval needs someone to approve
function refineBuyingTerms(
  data: {
    currencyCode?: CurrencyCode;
    currencyCodes: CurrencyCode[];
    fromOwnSite: boolean;
    confirmation: PurchaseConfirmation;
    ordering: PurchaseOrdering;
    approvalEnabled: boolean;
    approverUserIds: string[];
    amountTolerance?: CurrencyValue;
  },
  ctx: z.RefinementCtx,
) {
  if (!data.fromOwnSite) {
    if (
      data.ordering === PurchaseOrderingValues.RECEIPT_WITHOUT_ORDER_ALLOWED &&
      data.confirmation !== PurchaseConfirmationValues.NONE
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['confirmation'],
        message: 'Goods without an order have nothing to confirm or announce; pick Nothing',
      });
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

// The payment term one receiving site's orders carry when one of our own sites supplies it
export interface SupplierSitePaymentTerm {
  siteId: string;
  siteName: string;
  siteCode: string;
  paymentTermId: string;
  paymentTermName: string;
}

export const setSitePaymentTermSchema = z.object({
  siteId: z.uuid('Site is required'),
  paymentTermId: z.uuid('Payment term is required'),
});

export type SetSitePaymentTermFormData = z.infer<typeof setSitePaymentTermSchema>;

// The three settings an outside supplier's terms start on
export const DEFAULT_PURCHASE_CONTROLS: PurchaseControls = {
  confirmation: PurchaseConfirmationValues.NONE,
  invoicing: PurchaseInvoicingValues.SUPPLIER_INVOICE,
  ordering: PurchaseOrderingValues.ORDER_REQUIRED,
};

// The buying terms a form holds, as the server takes them: approvers and a threshold only while approval is on, no
// threshold as none (every purchase order), and amounts in the terms' currency; one of our own sites sends no settings,
// currencies or amounts, the server keeping it in the supplying site's legal entity's currency
export function toBuyingTermsPayload(data: BuyingTermsFormData): BuyingTermsPayload {
  const shared = {
    paymentTermId: data.paymentTermId,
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
  };
  const { currencyCode, amountTolerance } = data;
  if (data.fromOwnSite || !currencyCode || !amountTolerance) {
    return { ...shared, approvalThreshold: null, minOrderValue: null };
  }
  const inCurrency = (amount: { value: string } | undefined): CurrencyValue | null =>
    amount?.value ? { currency: currencyCode, value: amount.value } : null;
  return {
    ...shared,
    confirmation: data.confirmation,
    invoicing: data.invoicing,
    ordering: data.ordering,
    invoiceMatching: data.invoiceMatching,
    underDeliveryTolerancePct: data.underDeliveryTolerancePct,
    overDeliveryTolerancePct: data.unlimitedOverDelivery ? 0 : data.overDeliveryTolerancePct,
    unlimitedOverDelivery: data.unlimitedOverDelivery,
    currencyCode,
    currencyCodes: data.currencyCodes,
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
    paymentTermId: terms.paymentTermId,
    fromOwnSite: terms.supplyingSiteId !== null,
    confirmation: terms.confirmation,
    invoicing: terms.invoicing,
    ordering: terms.ordering,
    invoiceMatching: terms.invoiceMatching,
    underDeliveryTolerancePct: terms.underDeliveryTolerancePct,
    overDeliveryTolerancePct: terms.overDeliveryTolerancePct,
    unlimitedOverDelivery: terms.unlimitedOverDelivery,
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
