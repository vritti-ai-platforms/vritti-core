import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyField } from '@vritti/quantum-ui/zod';
import { type ExchangeRatio, ratioOfRate } from '@/utils/exchangeRatio';
import {
  DELIVERY_COST_CATEGORY_LABELS,
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
  type DeliveryCostDistribution,
  DeliveryCostDistributionValues,
} from './delivery-costs';
import { exchangeRateField } from './exchange-rate';
import type { ImportChargeKind } from './import-rules';
import { INCOTERM_OPTIONS, IncotermValues } from './supplier-po-enrollments';

export const ImportConsignmentStatusValues = {
  PLANNED: 'PLANNED',
  IN_TRANSIT: 'IN_TRANSIT',
  AT_CUSTOMS: 'AT_CUSTOMS',
  CLEARED: 'CLEARED',
} as const;
export type ImportConsignmentStatus =
  (typeof ImportConsignmentStatusValues)[keyof typeof ImportConsignmentStatusValues];

export const importConsignmentStatusConfig: Record<
  ImportConsignmentStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  PLANNED: { label: 'Planned', variant: 'outline' },
  IN_TRANSIT: { label: 'In Transit', variant: 'info' },
  AT_CUSTOMS: { label: 'At Customs', variant: 'warning' },
  CLEARED: { label: 'Cleared', variant: 'success' },
};

const { DDP: _supplierImports, ...ImportDeliveryTermsValues } = IncotermValues;
export type ImportDeliveryTerms = (typeof ImportDeliveryTermsValues)[keyof typeof ImportDeliveryTermsValues];

// Every term but Delivered Duty Paid, under which the supplier imports the goods itself
export const IMPORT_DELIVERY_TERMS_OPTIONS = INCOTERM_OPTIONS.filter((option) => option.value !== IncotermValues.DDP);

export const IMPORT_COST_CATEGORY_LABELS: Record<DeliveryCostCategory, string> = {
  ...DELIVERY_COST_CATEGORY_LABELS,
  CUSTOMS: 'Customs Clearance',
};

export const IMPORT_COST_CATEGORY_OPTIONS = Object.values(DeliveryCostCategoryValues).map((value) => ({
  value,
  label: IMPORT_COST_CATEGORY_LABELS[value],
}));

export const CustomsDeclarationStatusValues = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
  SUPERSEDED: 'SUPERSEDED',
} as const;
export type CustomsDeclarationStatus =
  (typeof CustomsDeclarationStatusValues)[keyof typeof CustomsDeclarationStatusValues];

export const customsDeclarationStatusConfig: Record<
  CustomsDeclarationStatus,
  { label: string; variant: BadgeProps['variant'] }
> = {
  DRAFT: { label: 'Draft', variant: 'outline' },
  POSTED: { label: 'Posted', variant: 'success' },
  SUPERSEDED: { label: 'Superseded', variant: 'secondary' },
};

export const CustomsDutyPayerValues = { IMPORTER: 'IMPORTER', AGENT: 'AGENT' } as const;
export type CustomsDutyPayer = (typeof CustomsDutyPayerValues)[keyof typeof CustomsDutyPayerValues];

export const CUSTOMS_DUTY_PAYER_LABELS: Record<CustomsDutyPayer, string> = {
  IMPORTER: 'Us',
  AGENT: 'Customs Agent',
};

export interface ImportConsignment {
  id: string;
  consignmentNumber: string;
  legalEntityId: string;
  siteId: string;
  siteName: string;
  siteCode: string;
  status: ImportConsignmentStatus;
  countryCode: string;
  currencyCode: CurrencyCode;
  deliveryTerms: ImportDeliveryTerms;
  deliveryTermsPlace: string | null;
  transportDocumentNumber: string | null;
  expectedArrivalDate: string;
  notes: string | null;
  supplierNames: string[];
  deliveryNumbers: string[];
  // The declaration customs assessed it by
  declarationNumber: string | null;
  hasReceivedGoods: boolean;
  canDelete: boolean;
  createdAt: string;
}

export type ImportConsignmentsTableResponse = TableResponse<ImportConsignment>;

export interface ImportConsignmentCounts {
  lineCount: number;
  costCount: number;
  declarationCount: number;
}

export interface ImportConsignmentLine {
  id: string;
  inboundDeliveryId: string;
  deliveryNumber: string;
  supplierId: string;
  supplierName: string;
  purchaseOrderId: string;
  poNumber: string;
  inventoryItemId: string;
  inventoryItemName: string;
  uomSymbol: string;
  quantity: number;
  receivedQuantity: number;
  commodityCode: string | null;
  originCountryCode: string | null;
}

export interface ImportCost {
  id: string;
  category: DeliveryCostCategory;
  payeeSupplierId: string;
  payeeSupplierName: string;
  description: string | null;
  amount: CurrencyValue;
  exchangeRate: ExchangeRatio;
  distribution: DeliveryCostDistribution;
  inCustomsValue: boolean;
  value: CurrencyValue;
  invoicedValue: CurrencyValue | null;
  landedValue: CurrencyValue;
  invoice: { id: string; documentNumber: string; status: string } | null;
}

export interface CustomsDeclarationCharge {
  id: string;
  code: string;
  name: string;
  kind: ImportChargeKind;
  isRecoverable: boolean;
  base: CurrencyValue | null;
  calculatedAmount: CurrencyValue | null;
  assessedAmount: CurrencyValue | null;
  isAmountChanged: boolean;
}

export interface CustomsDeclarationLine {
  id: string;
  consignmentLineId: string;
  inventoryItemName: string;
  commodityCode: string | null;
  originCountryCode: string | null;
  calculatedValue: CurrencyValue | null;
  customsValue: CurrencyValue | null;
  isValueChanged: boolean;
  charges: CustomsDeclarationCharge[];
}

export interface CustomsDeclaration {
  id: string;
  amendsId: string | null;
  status: CustomsDeclarationStatus;
  declarationNumber: string;
  declarationDate: string;
  rates: Record<string, ExchangeRatio>;
  paidBy: CustomsDutyPayer;
  agentSupplierId: string | null;
  agentSupplierName: string | null;
  paidOn: string | null;
  paymentReference: string | null;
  notes: string | null;
  postedAt: string | null;
  customsValue: CurrencyValue | null;
  totalAmount: CurrencyValue | null;
  recoverableAmount: CurrencyValue | null;
  lines: CustomsDeclarationLine[];
}

export interface ImportWorkedLine {
  lineId: string;
  inventoryItemName: string;
  goodsValue: CurrencyValue | null;
  freight: CurrencyValue | null;
  insurance: CurrencyValue | null;
  customsValue: CurrencyValue | null;
  duty: CurrencyValue | null;
  recoverableTax: CurrencyValue | null;
  costs: CurrencyValue | null;
  landed: CurrencyValue;
}

export interface ImportWorkings {
  isAssessed: boolean;
  onDate: string;
  currencyCode: CurrencyCode;
  rates: Record<string, ExchangeRatio>;
  missingRates: string[];
  customsValue: CurrencyValue | null;
  duty: CurrencyValue | null;
  recoverableTax: CurrencyValue | null;
  costs: CurrencyValue | null;
  landed: CurrencyValue;
  charges: {
    code: string;
    name: string;
    kind: ImportChargeKind;
    isRecoverable: boolean;
    amount: CurrencyValue | null;
  }[];
  lines: ImportWorkedLine[];
  issues: { lineId: string | null; message: string }[];
}

export type ImportableDeliverySelectSource = 'id' | 'deliveryNumber' | 'displayName';
export type ImportableDeliverySelectSort = 'expected';

const deliveriesField = z.array(z.uuid(), { error: 'Pick a delivery' }).min(1, 'Pick a delivery');

const consignmentFields = {
  deliveryTerms: z.enum(ImportDeliveryTermsValues, { error: 'Delivery terms are required' }),
  deliveryTermsPlace: z.string().max(100, 'At most 100 characters'),
  transportDocumentNumber: z.string().max(100, 'At most 100 characters'),
  expectedArrivalDate: z.string({ error: 'Arrival date is required' }).min(1, 'Arrival date is required'),
  notes: z.string().max(2000, 'At most 2000 characters'),
};

export const createImportConsignmentSchema = z.object({
  siteId: z.uuid('Site is required'),
  inboundDeliveryIds: deliveriesField,
  ...consignmentFields,
});
export const updateImportConsignmentSchema = z.object(consignmentFields);
export const addImportDeliveriesSchema = z.object({ inboundDeliveryIds: deliveriesField });

export type CreateImportConsignmentFormData = z.infer<typeof createImportConsignmentSchema>;
export type UpdateImportConsignmentFormData = z.infer<typeof updateImportConsignmentSchema>;
export type AddImportDeliveriesFormData = z.infer<typeof addImportDeliveriesSchema>;

export const updateImportLineSchema = z.object({
  commodityCode: z.string().trim().max(20, 'At most 20 characters'),
  originCountryCode: z.string().length(2).nullish(),
});
export type UpdateImportLineFormData = z.infer<typeof updateImportLineSchema>;

export const importCostSchema = z.object({
  category: z.enum(DeliveryCostCategoryValues, { error: 'Pick what it is for' }),
  payeeSupplierId: z.uuid('Pick who bills it'),
  description: z.string().max(200, 'At most 200 characters'),
  amount: zodCurrencyField({ required: 'Amount is required', positive: true }),
  exchangeRate: exchangeRateField().optional(),
  distribution: z.enum(DeliveryCostDistributionValues),
  inCustomsValue: z.boolean(),
});
export type ImportCostFormData = z.infer<typeof importCostSchema>;

export const customsDeclarationSchema = z
  .object({
    declarationNumber: z
      .string({ error: 'Declaration number is required' })
      .trim()
      .min(1, 'Declaration number is required')
      .max(100, 'At most 100 characters'),
    declarationDate: z.string({ error: 'Date is required' }).min(1, 'Date is required'),
    rates: z.record(z.string(), exchangeRateField('Exchange rate is required').optional()),
    paidBy: z.enum(CustomsDutyPayerValues),
    agentSupplierId: z.uuid().optional(),
    notes: z.string().max(2000, 'At most 2000 characters'),
  })
  .refine((data) => data.paidBy !== CustomsDutyPayerValues.AGENT || !!data.agentSupplierId, {
    path: ['agentSupplierId'],
    message: 'Customs agent is required',
  });
export type CustomsDeclarationFormData = z.infer<typeof customsDeclarationSchema>;

export const assessedAmountSchema = z.object({ amount: zodCurrencyField({ required: 'Amount is required' }) });
export type AssessedAmountFormData = z.infer<typeof assessedAmountSchema>;

export const dutyPaymentSchema = z.object({
  paidOn: z.string({ error: 'Date is required' }).min(1, 'Date is required'),
  paymentReference: z.string().max(100, 'At most 100 characters'),
});
export type DutyPaymentFormData = z.infer<typeof dutyPaymentSchema>;

export interface ImportConsignmentPayload {
  deliveryTerms: ImportDeliveryTerms;
  deliveryTermsPlace: string | null;
  transportDocumentNumber: string | null;
  expectedArrivalDate: string;
  notes: string | null;
}

export interface CreateImportConsignmentPayload extends ImportConsignmentPayload {
  siteId: string;
  inboundDeliveryIds: string[];
}

export interface CreatedImportConsignment {
  id: string;
  consignmentNumber: string;
}

export interface ImportCostPayload {
  payeeSupplierId: string;
  description: string | null;
  amount: CurrencyValue;
  exchangeRate: ExchangeRatio | null;
  distribution: DeliveryCostDistribution;
  inCustomsValue: boolean;
}

export interface CustomsDeclarationPayload {
  declarationNumber: string;
  declarationDate: string;
  rates: ({ currencyCode: string } & ExchangeRatio)[];
  paidBy: CustomsDutyPayer;
  agentSupplierId: string | null;
  notes: string | null;
}

interface OnConsignment {
  consignmentId: string;
}

export interface UpdateImportConsignmentVars {
  id: string;
  data: ImportConsignmentPayload;
}

export interface SetImportConsignmentStatusVars {
  id: string;
  status: Exclude<ImportConsignmentStatus, typeof ImportConsignmentStatusValues.CLEARED>;
}

export interface AddImportDeliveriesVars extends OnConsignment {
  inboundDeliveryIds: string[];
}

export interface RemoveImportDeliveryVars extends OnConsignment {
  inboundDeliveryId: string;
}

export interface UpdateImportLineVars extends OnConsignment {
  lineId: string;
  data: { commodityCode: string | null; originCountryCode: string | null };
}

export interface AddImportCostVars extends OnConsignment {
  data: ImportCostPayload & { category: DeliveryCostCategory };
}

export interface UpdateImportCostVars extends OnConsignment {
  costId: string;
  data: ImportCostPayload;
}

export interface DeleteImportCostVars extends OnConsignment {
  costId: string;
}

export interface CreateCustomsDeclarationVars extends OnConsignment {
  data: CustomsDeclarationPayload;
}

export interface CustomsDeclarationVars extends OnConsignment {
  declarationId: string;
}

export interface UpdateCustomsDeclarationVars extends CustomsDeclarationVars {
  data: CustomsDeclarationPayload;
}

export interface SetDeclaredValueVars extends CustomsDeclarationVars {
  lineId: string;
  customsValue: CurrencyValue | null;
}

export interface SetAssessedChargeVars extends CustomsDeclarationVars {
  chargeId: string;
  assessedAmount: CurrencyValue | null;
}

export interface RecordDutyPaymentVars extends CustomsDeclarationVars {
  data: { paidOn: string; paymentReference: string | null };
}

// Turns a consignment's form into what the API takes
export function importConsignmentPayload(data: UpdateImportConsignmentFormData): ImportConsignmentPayload {
  return {
    deliveryTerms: data.deliveryTerms,
    deliveryTermsPlace: data.deliveryTermsPlace.trim() || null,
    transportDocumentNumber: data.transportDocumentNumber.trim() || null,
    expectedArrivalDate: data.expectedArrivalDate,
    notes: data.notes.trim() || null,
  };
}

// Turns a cost's form into what the API takes; the schema has already required the amount
export function importCostPayload(data: ImportCostFormData, currencyCode: string): ImportCostPayload {
  const amount = data.amount as CurrencyValue;
  return {
    payeeSupplierId: data.payeeSupplierId,
    description: data.description.trim() || null,
    amount,
    exchangeRate:
      amount.currency === currencyCode || data.exchangeRate === undefined ? null : ratioOfRate(data.exchangeRate),
    distribution: data.distribution,
    inCustomsValue: data.category !== DeliveryCostCategoryValues.CUSTOMS && data.inCustomsValue,
  };
}

// Turns a declaration's form into what the API takes
export function customsDeclarationPayload(data: CustomsDeclarationFormData): CustomsDeclarationPayload {
  return {
    declarationNumber: data.declarationNumber,
    declarationDate: data.declarationDate,
    rates: Object.entries(data.rates).flatMap(([currencyCode, rate]) =>
      rate === undefined ? [] : [{ currencyCode, ...ratioOfRate(rate) }],
    ),
    paidBy: data.paidBy,
    agentSupplierId: data.paidBy === CustomsDutyPayerValues.AGENT && data.agentSupplierId ? data.agentSupplierId : null,
    notes: data.notes.trim() || null,
  };
}
