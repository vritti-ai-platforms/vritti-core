import type { CurrencyCode, CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCurrencyCode, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';
import { type StandardMeasure, StandardMeasureValues } from './uom-measures';

export const DeliveryCostCategoryValues = { FREIGHT: 'FREIGHT', INSURANCE: 'INSURANCE', CUSTOMS: 'CUSTOMS' } as const;
export type DeliveryCostCategory = (typeof DeliveryCostCategoryValues)[keyof typeof DeliveryCostCategoryValues];

export const DELIVERY_COST_CATEGORY_LABELS: Record<DeliveryCostCategory, string> = {
  FREIGHT: 'Freight',
  INSURANCE: 'Insurance',
  CUSTOMS: 'Customs',
};

export const DeliveryCostCalculationValues = {
  FIXED: 'FIXED',
  PER_QUANTITY: 'PER_QUANTITY',
  PERCENT: 'PERCENT',
  PER_GROSS_WEIGHT: 'PER_GROSS_WEIGHT',
  PER_NET_WEIGHT: 'PER_NET_WEIGHT',
  PER_VOLUME: 'PER_VOLUME',
} as const;
export type DeliveryCostCalculation =
  (typeof DeliveryCostCalculationValues)[keyof typeof DeliveryCostCalculationValues];

export const DELIVERY_COST_CALCULATION_LABELS: Record<DeliveryCostCalculation, string> = {
  FIXED: 'Fixed Amount',
  PER_QUANTITY: 'Amount per Quantity',
  PERCENT: 'Percentage of Goods',
  PER_GROSS_WEIGHT: 'Amount per Gross Weight',
  PER_NET_WEIGHT: 'Amount per Net Weight',
  PER_VOLUME: 'Amount per Volume',
};

// Whether a cost is an amount for each one of a unit: of the quantity, of what it weighs, or of what it fills
export function isPerUnitDeliveryCost(calculation: DeliveryCostCalculation | undefined): boolean {
  return (
    calculation !== undefined &&
    calculation !== DeliveryCostCalculationValues.FIXED &&
    calculation !== DeliveryCostCalculationValues.PERCENT
  );
}

// What the unit of a cost charged by weight or volume has to measure; nothing for a cost per quantity
export function deliveryCostMeasure(calculation: DeliveryCostCalculation | undefined): StandardMeasure | undefined {
  if (calculation === DeliveryCostCalculationValues.PER_VOLUME) return StandardMeasureValues.VOLUME;
  if (
    calculation === DeliveryCostCalculationValues.PER_GROSS_WEIGHT ||
    calculation === DeliveryCostCalculationValues.PER_NET_WEIGHT
  ) {
    return StandardMeasureValues.WEIGHT;
  }
  return undefined;
}

export const DeliveryCostDistributionValues = {
  BY_VALUE: 'BY_VALUE',
  BY_QUANTITY: 'BY_QUANTITY',
  EQUAL: 'EQUAL',
} as const;
export type DeliveryCostDistribution =
  (typeof DeliveryCostDistributionValues)[keyof typeof DeliveryCostDistributionValues];

export const DELIVERY_COST_DISTRIBUTION_LABELS: Record<DeliveryCostDistribution, string> = {
  BY_VALUE: 'By Value',
  BY_QUANTITY: 'By Quantity',
  EQUAL: 'Equally',
};

// Who besides the supplier of the goods bills each cost
export const DELIVERY_COST_BILLER_LABELS: Record<DeliveryCostCategory, string> = {
  FREIGHT: 'Carrier',
  INSURANCE: 'Insurer',
  CUSTOMS: 'Customs Agent',
};

export const DELIVERY_COST_CATEGORY_OPTIONS = optionsOf(DELIVERY_COST_CATEGORY_LABELS);
export const DELIVERY_COST_CALCULATION_OPTIONS = optionsOf(DELIVERY_COST_CALCULATION_LABELS);
export const DELIVERY_COST_DISTRIBUTION_OPTIONS = optionsOf(DELIVERY_COST_DISTRIBUTION_LABELS);

function optionsOf<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

// How a delivery cost is charged, as the supplier's terms and an order's own costs both carry it
export interface DeliveryCostRule {
  calculation: DeliveryCostCalculation;
  wholeOrder: boolean;
  distribution: DeliveryCostDistribution | null;
  amount: CurrencyValue | null;
  percent: number | null;
  uomId: string | null;
  uomSymbol: string | null;
}

// One break of a delivery cost: from a quantity of its unit or a goods value, the amount or percentage it charges
export interface DeliveryCostScale {
  fromQuantity: number | null;
  fromValue: CurrencyValue | null;
  amount: CurrencyValue | null;
  percent: number | null;
}

export interface SupplierDeliveryCost extends DeliveryCostRule {
  id: string;
  supplierId: string;
  supplierItemId: string | null;
  itemName: string | null;
  itemUomSymbol: string | null;
  category: DeliveryCostCategory;
  currencyCode: CurrencyCode;
  payeeSupplierId: string | null;
  payeeSupplierName: string | null;
  validFrom: string;
  validTo: string | null;
  scales: DeliveryCostScale[];
  isInForce: boolean;
}

export type SupplierDeliveryCostsTableResponse = TableResponse<SupplierDeliveryCost>;

export interface DeliveryCostLineShare {
  purchaseOrderItemId: string;
  itemName: string;
  basisQuantity: number | null;
  // Null while its quantity can't be worked out
  value: CurrencyValue | null;
}

export interface DeliveryCostReceipt {
  id: string;
  grNumber: string;
  itemName: string;
  payeeSupplierId: string;
  payeeSupplierName: string;
  value: CurrencyValue;
  invoicedValue: CurrencyValue;
}

export interface PurchaseOrderDeliveryCost extends DeliveryCostRule {
  id: string;
  purchaseOrderItemId: string | null;
  itemName: string | null;
  category: DeliveryCostCategory;
  payeeSupplierId: string;
  payeeSupplierName: string;
  // The currency it was agreed in while the order has no rate from it; it adds nothing until one is set
  pendingRateCurrencyCode: CurrencyCode | null;
  fromSupplierTerms: boolean;
  isChanged: boolean;
  // Null while it can't be worked out or the order has no rate from its currency
  value: CurrencyValue | null;
  receivedValue: CurrencyValue;
  invoicedValue: CurrencyValue;
  lines: DeliveryCostLineShare[];
  receipts: DeliveryCostReceipt[];
}

// What an item is missing for a cost charged by weight, volume or a unit to be worked out
export const MissingCostBasisValues = {
  WEIGHT: 'WEIGHT',
  NET_WEIGHT: 'NET_WEIGHT',
  VOLUME: 'VOLUME',
  CONVERSION: 'CONVERSION',
} as const;
export type MissingCostBasis = (typeof MissingCostBasisValues)[keyof typeof MissingCostBasisValues];

export interface MissingDeliveryCostBasis {
  inventoryItemId: string;
  itemName: string;
  basis: MissingCostBasis;
  // The cost's unit, where the item has no conversion to it
  uomSymbol: string | null;
  // Whether it was added since, so the costs only have to be worked out again
  isNowKnown: boolean;
}

export interface PurchaseOrderDeliveryCosts {
  goodsAmount: CurrencyValue;
  // Null while one of its costs is not known
  freightAmount: CurrencyValue | null;
  insuranceAmount: CurrencyValue | null;
  customsAmount: CurrencyValue | null;
  totalAmount: CurrencyValue | null;
  costs: PurchaseOrderDeliveryCost[];
  // The order can't be sent or confirmed until this is empty
  missing: MissingDeliveryCostBasis[];
}

// What goods receipts took of freight, insurance or customs that an invoice can settle
export interface InvoiceableDeliveryCost {
  deliveryCostReceiptId: string;
  category: DeliveryCostCategory;
  purchaseOrderId: string;
  poNumber: string;
  grNumber: string;
  inventoryItemName: string;
  primaryUomSymbol: string;
  quantity: number;
  openQuantity: number;
  value: CurrencyValue;
  openValue: CurrencyValue;
}

// What a supplier's freight, insurance and customs add to an item at a quantity, as the supplier picker shows it
export interface SupplierPickerDeliveryCost {
  lineCost: CurrencyValue;
  unitCost: CurrencyValue;
  landedUnitPrice: CurrencyValue;
  wholeOrderCost: CurrencyValue | null;
  hasUncountedCost: boolean;
  // The currencies of costs left out because the organization keeps no exchange rate from them
  unratedCurrencyCodes: string[];
}

// Who bills a delivery cost: the supplier of the goods, or another company marked for it
export const DeliveryCostBillerValues = { SUPPLIER: 'SUPPLIER', OTHER: 'OTHER' } as const;
export type DeliveryCostBiller = (typeof DeliveryCostBillerValues)[keyof typeof DeliveryCostBillerValues];

const billerFields = {
  billedBy: z.enum(Object.values(DeliveryCostBillerValues)),
  payeeSupplierId: z.uuid().optional(),
};

type BillerFormValues = { billedBy: DeliveryCostBiller; payeeSupplierId?: string };

// Another company has to be named
function checkBiller({ billedBy, payeeSupplierId }: BillerFormValues, ctx: z.RefinementCtx): void {
  if (billedBy === DeliveryCostBillerValues.OTHER && !payeeSupplierId) {
    ctx.addIssue({ code: 'custom', path: ['payeeSupplierId'], message: 'Pick who bills it' });
  }
}

// Who bills a cost as its form starts: another company once one is named that isn't the supplier of the goods
export function deliveryCostBillerFormValues(payeeSupplierId: string | null, supplierId: string): BillerFormValues {
  return payeeSupplierId === null || payeeSupplierId === supplierId
    ? { billedBy: DeliveryCostBillerValues.SUPPLIER }
    : { billedBy: DeliveryCostBillerValues.OTHER, payeeSupplierId };
}

// The company named to bill a cost, or nothing when the supplier of the goods does
export function otherDeliveryCostBiller({ billedBy, payeeSupplierId }: BillerFormValues): string | undefined {
  return billedBy === DeliveryCostBillerValues.OTHER ? payeeSupplierId : undefined;
}

const ruleFields = {
  calculation: z.enum(Object.values(DeliveryCostCalculationValues), { error: 'How it is charged is required' }),
  wholeOrder: z.boolean().optional(),
  distribution: z.enum(Object.values(DeliveryCostDistributionValues)).optional(),
  amount: zodCurrencyField({ optional: true, positive: true }),
  percent: zodNumericField({ nullable: true, positive: true, max: 100, maxMessage: 'At most 100' }).optional(),
  uomId: z.uuid().optional(),
};

type RuleFormValues = {
  calculation: DeliveryCostCalculation;
  amount?: { currency: CurrencyCode; value: string };
  percent?: number | null;
  uomId?: string;
};

// A percentage needs its percent, an amount per quantity its amount and unit, a fixed amount its amount
function checkRule(rule: RuleFormValues, ctx: z.RefinementCtx): void {
  if (rule.calculation === DeliveryCostCalculationValues.PERCENT) {
    if (rule.percent === null || rule.percent === undefined) {
      ctx.addIssue({ code: 'custom', path: ['percent'], message: 'Percentage is required' });
    }
    return;
  }
  if (!rule.amount?.value) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount is required' });
  if (isPerUnitDeliveryCost(rule.calculation) && !rule.uomId) {
    ctx.addIssue({ code: 'custom', path: ['uomId'], message: 'Unit is required' });
  }
}

// A delivery cost's breaks as its form holds them; a break just added holds nothing yet
const scalesField = z.array(
  z.object({
    fromQuantity: zodNumericField({ nullable: true, positive: true, decimals: 3 }).optional(),
    fromValue: zodCurrencyField({ optional: true, positive: true }),
    amount: zodCurrencyField({ optional: true, positive: true }),
    percent: zodNumericField({ nullable: true, positive: true, max: 100, maxMessage: 'At most 100' }).optional(),
  }),
);

type ScaleFormValues = z.infer<typeof scalesField>[number];

// Each break starts at a quantity (a cost charged per quantity) or a goods value (any other), gives an amount or a
// percentage as the cost is charged, and no two start at the same point
function checkScales(calculation: DeliveryCostCalculation, scales: ScaleFormValues[], ctx: z.RefinementCtx): void {
  const perQuantity = isPerUnitDeliveryCost(calculation);
  const percent = calculation === DeliveryCostCalculationValues.PERCENT;
  const startOf = (scale: ScaleFormValues) => (perQuantity ? scale.fromQuantity : scale.fromValue?.value);
  scales.forEach((scale, index) => {
    const startPath = ['scales', index, perQuantity ? 'fromQuantity' : 'fromValue'];
    const start = startOf(scale);
    if (start === null || start === undefined || start === '') {
      ctx.addIssue({
        code: 'custom',
        path: startPath,
        message: perQuantity ? 'Quantity is required' : 'Value is required',
      });
    } else if (scales.findIndex((other) => String(startOf(other)) === String(start)) !== index) {
      ctx.addIssue({ code: 'custom', path: startPath, message: 'Another break starts here' });
    }
    if (percent && (scale.percent === null || scale.percent === undefined)) {
      ctx.addIssue({ code: 'custom', path: ['scales', index, 'percent'], message: 'Percentage is required' });
    }
    if (!percent && !scale.amount?.value) {
      ctx.addIssue({ code: 'custom', path: ['scales', index, 'amount'], message: 'Amount is required' });
    }
  });
}

export const addSupplierDeliveryCostSchema = z
  .object({
    category: z.enum(Object.values(DeliveryCostCategoryValues), { error: 'What it is for is required' }),
    supplierItemId: z.uuid().optional(),
    currencyCode: zodCurrencyCode(),
    ...billerFields,
    validFrom: z.string({ error: 'First day is required' }).min(1, 'First day is required'),
    validTo: z.string().nullish(),
    ...ruleFields,
    scales: scalesField,
  })
  .superRefine((data, ctx) => {
    checkRule(data, ctx);
    checkBiller(data, ctx);
    checkScales(data.calculation, data.scales, ctx);
    if (data.validTo && data.validTo < data.validFrom) {
      ctx.addIssue({ code: 'custom', path: ['validTo'], message: 'Must be on or after the first day' });
    }
  });

export const updateSupplierDeliveryCostSchema = z
  .object({
    ...billerFields,
    validTo: z.string().nullish(),
    ...ruleFields,
    scales: scalesField,
  })
  .superRefine((data, ctx) => {
    checkRule(data, ctx);
    checkBiller(data, ctx);
    checkScales(data.calculation, data.scales, ctx);
  });

export const purchaseOrderDeliveryCostSchema = z
  .object({
    category: z.enum(Object.values(DeliveryCostCategoryValues), { error: 'What it is for is required' }),
    purchaseOrderItemId: z.uuid().optional(),
    ...billerFields,
    ...ruleFields,
  })
  .superRefine((data, ctx) => {
    checkRule(data, ctx);
    checkBiller(data, ctx);
  });

export const deliveryCostPayeeSchema = z.object(billerFields).superRefine(checkBiller);

export type AddSupplierDeliveryCostFormData = z.infer<typeof addSupplierDeliveryCostSchema>;
export type UpdateSupplierDeliveryCostFormData = z.infer<typeof updateSupplierDeliveryCostSchema>;
export type PurchaseOrderDeliveryCostFormData = z.infer<typeof purchaseOrderDeliveryCostSchema>;
export type DeliveryCostPayeeFormData = z.infer<typeof deliveryCostPayeeSchema>;

export interface DeliveryCostScalePayload {
  fromQuantity?: number;
  fromValue?: CurrencyValue;
  amount?: CurrencyValue;
  percent?: number;
}

export interface DeliveryCostRulePayload {
  calculation: DeliveryCostCalculation;
  wholeOrder?: boolean;
  distribution?: DeliveryCostDistribution;
  amount?: CurrencyValue;
  percent?: number;
  uomId?: string;
}

export interface AddSupplierDeliveryCostPayload extends DeliveryCostRulePayload {
  supplierItemId?: string;
  category: DeliveryCostCategory;
  currencyCode: CurrencyCode;
  payeeSupplierId?: string | null;
  validFrom: string;
  validTo?: string | null;
  scales: DeliveryCostScalePayload[];
}

export interface UpdateSupplierDeliveryCostPayload extends DeliveryCostRulePayload {
  payeeSupplierId?: string | null;
  validTo?: string | null;
  scales: DeliveryCostScalePayload[];
}

export interface UpdateSupplierDeliveryCostVars {
  costId: string;
  data: UpdateSupplierDeliveryCostPayload;
}

export interface PurchaseOrderDeliveryCostPayload extends DeliveryCostRulePayload {
  payeeSupplierId?: string;
}

export interface AddPurchaseOrderDeliveryCostPayload extends PurchaseOrderDeliveryCostPayload {
  purchaseOrderItemId?: string;
  category: DeliveryCostCategory;
}

export interface AddPurchaseOrderDeliveryCostVars {
  id: string;
  data: AddPurchaseOrderDeliveryCostPayload;
}

export interface UpdatePurchaseOrderDeliveryCostVars {
  id: string;
  costId: string;
  data: PurchaseOrderDeliveryCostPayload;
}

export interface PurchaseOrderDeliveryCostRef {
  id: string;
  costId: string;
}

export interface SetDeliveryCostReceiptPayeeVars {
  id: string;
  receiptId: string;
  payeeSupplierId: string;
}

// The part of a delivery cost form that says how it is charged, as the API takes it: only what its way of charging
// uses, every amount in the cost's currency
export function deliveryCostRulePayload(
  rule: Pick<
    PurchaseOrderDeliveryCostFormData,
    'calculation' | 'wholeOrder' | 'distribution' | 'amount' | 'percent' | 'uomId'
  >,
  currency: CurrencyCode,
  forOneItem: boolean,
): DeliveryCostRulePayload {
  const fixed = rule.calculation === DeliveryCostCalculationValues.FIXED;
  const percent = rule.calculation === DeliveryCostCalculationValues.PERCENT;
  const wholeOrder = fixed && !forOneItem && rule.wholeOrder === true;
  return {
    calculation: rule.calculation,
    ...(wholeOrder ? { wholeOrder: true, distribution: rule.distribution } : {}),
    ...(!percent && rule.amount ? { amount: { ...rule.amount, currency } } : {}),
    ...(percent && rule.percent !== null && rule.percent !== undefined ? { percent: rule.percent } : {}),
    ...(isPerUnitDeliveryCost(rule.calculation) && rule.uomId ? { uomId: rule.uomId } : {}),
  };
}

// The breaks a delivery cost form holds, as the API takes them for the way the cost is charged
export function deliveryCostScalesPayload(
  calculation: DeliveryCostCalculation,
  scales: ScaleFormValues[],
  currency: CurrencyCode,
): DeliveryCostScalePayload[] {
  const perQuantity = isPerUnitDeliveryCost(calculation);
  const percent = calculation === DeliveryCostCalculationValues.PERCENT;
  return scales.map((scale) => ({
    ...(perQuantity && scale.fromQuantity !== null && scale.fromQuantity !== undefined
      ? { fromQuantity: scale.fromQuantity }
      : {}),
    ...(!perQuantity && scale.fromValue ? { fromValue: { ...scale.fromValue, currency } } : {}),
    ...(!percent && scale.amount ? { amount: { ...scale.amount, currency } } : {}),
    ...(percent && scale.percent !== null && scale.percent !== undefined ? { percent: scale.percent } : {}),
  }));
}

// A delivery cost's breaks as its edit form starts with them
export function deliveryCostScaleFormValues(scales: DeliveryCostScale[]): ScaleFormValues[] {
  return scales.map((scale) => ({
    fromQuantity: scale.fromQuantity,
    fromValue: scale.fromValue === null ? undefined : scale.fromValue,
    amount: scale.amount === null ? undefined : scale.amount,
    percent: scale.percent,
  }));
}
