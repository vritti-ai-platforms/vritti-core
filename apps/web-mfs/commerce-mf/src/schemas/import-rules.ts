import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodCurrencyField, zodNumericField } from '@vritti/quantum-ui/zod';

export const ImportChargeKindValues = { DUTY: 'DUTY', IMPORT_TAX: 'IMPORT_TAX', FEE: 'FEE' } as const;
export type ImportChargeKind = (typeof ImportChargeKindValues)[keyof typeof ImportChargeKindValues];

export const IMPORT_CHARGE_KIND_LABELS: Record<ImportChargeKind, string> = {
  DUTY: 'Duty',
  IMPORT_TAX: 'Import Tax',
  FEE: 'Fee',
};

export const ImportTariffCalculationValues = {
  PERCENT: 'PERCENT',
  PER_QUANTITY: 'PER_QUANTITY',
  PERCENT_PLUS_PER_QUANTITY: 'PERCENT_PLUS_PER_QUANTITY',
  HIGHER_OF_BOTH: 'HIGHER_OF_BOTH',
  LOWER_OF_BOTH: 'LOWER_OF_BOTH',
} as const;
export type ImportTariffCalculation =
  (typeof ImportTariffCalculationValues)[keyof typeof ImportTariffCalculationValues];

export const IMPORT_TARIFF_CALCULATION_LABELS: Record<ImportTariffCalculation, string> = {
  PERCENT: 'Percentage',
  PER_QUANTITY: 'Amount per Unit',
  PERCENT_PLUS_PER_QUANTITY: 'Percentage plus Amount per Unit',
  HIGHER_OF_BOTH: 'Higher of Percentage and Amount per Unit',
  LOWER_OF_BOTH: 'Lower of Percentage and Amount per Unit',
};

export const IMPORT_CHARGE_KIND_OPTIONS = optionsOf(IMPORT_CHARGE_KIND_LABELS);
export const IMPORT_TARIFF_CALCULATION_OPTIONS = optionsOf(IMPORT_TARIFF_CALCULATION_LABELS);

function optionsOf<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

// Whether a tariff has a percentage, and whether it has an amount for each one of a unit
export function tariffParts(calculation: ImportTariffCalculation | undefined): { percent: boolean; amount: boolean } {
  return {
    percent: calculation !== undefined && calculation !== ImportTariffCalculationValues.PER_QUANTITY,
    amount: calculation !== undefined && calculation !== ImportTariffCalculationValues.PERCENT,
  };
}

export interface ImportCharge {
  id: string;
  countryCode: string;
  code: string;
  name: string;
  kind: ImportChargeKind;
  sequence: number;
  onCustomsValue: boolean;
  baseCharges: { id: string; name: string }[];
  appliesToAllGoods: boolean;
  isRecoverable: boolean;
  minimumAmount: CurrencyValue | null;
  maximumAmount: CurrencyValue | null;
  isActive: boolean;
  tariffCount: number;
}

export interface ImportTariff {
  id: string;
  chargeId: string;
  chargeName: string;
  countryCode: string;
  commodityCode: string | null;
  originCountryCode: string | null;
  calculation: ImportTariffCalculation;
  percent: number | null;
  amount: CurrencyValue | null;
  uomId: string | null;
  uomSymbol: string | null;
  validFrom: string;
  validTo: string | null;
}

export interface ImportValueRule {
  id: string;
  countryCode: string;
  includesFreight: boolean;
  includesInsurance: boolean;
  assumedFreightPercent: number | null;
  assumedInsurancePercent: number | null;
}

export type ImportChargesTableResponse = TableResponse<ImportCharge>;
export type ImportTariffsTableResponse = TableResponse<ImportTariff>;
export type ImportValueRulesTableResponse = TableResponse<ImportValueRule>;

export type ImportChargeSelectSource = 'id' | 'name' | 'countryCode' | 'code';
export type ImportChargeSelectSort = 'sequence';

const countryField = z.string({ error: 'Country is required' }).length(2, 'Country is required');

const chargeFields = {
  name: z.string({ error: 'Name is required' }).trim().min(1, 'Name is required').max(255, 'At most 255 characters'),
  kind: z.enum(ImportChargeKindValues, { error: 'Kind is required' }),
  sequence: zodNumericField({ required: 'Place is required', integer: true, positive: true, nonZero: true, max: 1000 }),
  onCustomsValue: z.boolean(),
  baseChargeIds: z.array(z.uuid()),
  appliesToAllGoods: z.boolean(),
  isRecoverable: z.boolean(),
  minimumAmount: zodCurrencyField({ optional: true }),
  maximumAmount: zodCurrencyField({ optional: true }),
  isActive: z.boolean(),
};

export const createImportChargeSchema = z.object({
  countryCode: countryField,
  code: zodCodeField({ max: 50 }),
  ...chargeFields,
});
export const updateImportChargeSchema = z.object(chargeFields);

export type CreateImportChargeFormData = z.infer<typeof createImportChargeSchema>;
export type UpdateImportChargeFormData = z.infer<typeof updateImportChargeSchema>;

const tariffFields = {
  commodityCode: z
    .string()
    .max(30, 'At most 30 characters')
    .regex(/^[0-9 .]*$/, 'Digits only'),
  originCountryCode: z.string().length(2).optional(),
  calculation: z.enum(ImportTariffCalculationValues, { error: 'Calculation is required' }),
  percent: zodNumericField({ min: 0, max: 999, decimals: 4 }).optional(),
  amount: zodCurrencyField({ optional: true }),
  uomId: z.uuid().optional(),
  validFrom: z.string({ error: 'First day is required' }).min(1, 'First day is required'),
  validTo: z.string().nullish(),
};

type TariffRate = Pick<z.infer<z.ZodObject<typeof tariffFields>>, 'calculation' | 'percent' | 'amount' | 'uomId'>;

function requireRate(tariff: TariffRate, ctx: z.RefinementCtx): void {
  const parts = tariffParts(tariff.calculation);
  if (parts.percent && tariff.percent === undefined) {
    ctx.addIssue({ code: 'custom', path: ['percent'], message: 'Percentage is required' });
  }
  if (parts.amount && !tariff.amount?.value) {
    ctx.addIssue({ code: 'custom', path: ['amount'], message: 'Amount is required' });
  }
  if (parts.amount && !tariff.uomId) {
    ctx.addIssue({ code: 'custom', path: ['uomId'], message: 'Unit is required' });
  }
}

export const createImportTariffSchema = z
  .object({ chargeId: z.uuid('Import charge is required'), ...tariffFields })
  .superRefine(requireRate);
export const updateImportTariffSchema = z.object(tariffFields).superRefine(requireRate);

export type CreateImportTariffFormData = z.infer<typeof createImportTariffSchema>;
export type UpdateImportTariffFormData = z.infer<typeof updateImportTariffSchema>;

const assumedPercentField = zodNumericField({ positive: true, nonZero: true, max: 100, decimals: 4, nullable: true });
const valueRuleFields = {
  includesFreight: z.boolean(),
  includesInsurance: z.boolean(),
  assumedFreightPercent: assumedPercentField.optional(),
  assumedInsurancePercent: assumedPercentField.optional(),
};

export const createImportValueRuleSchema = z.object({ countryCode: countryField, ...valueRuleFields });
export const updateImportValueRuleSchema = z.object(valueRuleFields);

export type CreateImportValueRuleFormData = z.infer<typeof createImportValueRuleSchema>;
export type UpdateImportValueRuleFormData = z.infer<typeof updateImportValueRuleSchema>;

export interface ImportChargePayload {
  name: string;
  kind: ImportChargeKind;
  sequence: number;
  onCustomsValue: boolean;
  baseChargeIds: string[];
  appliesToAllGoods: boolean;
  isRecoverable: boolean;
  minimumAmount: CurrencyValue | null;
  maximumAmount: CurrencyValue | null;
  isActive: boolean;
}

export interface CreateImportChargePayload extends ImportChargePayload {
  countryCode: string;
  code: string;
}

export interface ImportTariffPayload {
  commodityCode: string | null;
  originCountryCode: string | null;
  calculation: ImportTariffCalculation;
  percent: number | null;
  amount: CurrencyValue | null;
  uomId: string | null;
  validFrom: string;
  validTo: string | null;
}

export interface CreateImportTariffPayload extends ImportTariffPayload {
  chargeId: string;
}

export interface ImportValueRulePayload {
  includesFreight: boolean;
  includesInsurance: boolean;
  assumedFreightPercent: number | null;
  assumedInsurancePercent: number | null;
}

export interface CreateImportValueRulePayload extends ImportValueRulePayload {
  countryCode: string;
}

export interface UpdateImportRuleVars<TPayload> {
  id: string;
  data: TPayload;
}

// Turns a charge's form into what the API takes, an empty limit being none
export function importChargePayload(data: UpdateImportChargeFormData): ImportChargePayload {
  return {
    name: data.name,
    kind: data.kind,
    sequence: data.sequence,
    onCustomsValue: data.onCustomsValue,
    baseChargeIds: data.baseChargeIds,
    appliesToAllGoods: data.appliesToAllGoods,
    isRecoverable: data.isRecoverable,
    minimumAmount: data.minimumAmount?.value ? data.minimumAmount : null,
    maximumAmount: data.maximumAmount?.value ? data.maximumAmount : null,
    isActive: data.isActive,
  };
}

// Turns a tariff's form into what the API takes, with only the rate its calculation uses
export function importTariffPayload(data: UpdateImportTariffFormData): ImportTariffPayload {
  const parts = tariffParts(data.calculation);
  return {
    commodityCode: data.commodityCode.trim() || null,
    originCountryCode: data.originCountryCode ?? null,
    calculation: data.calculation,
    percent: parts.percent && data.percent !== undefined ? data.percent : null,
    amount: parts.amount && data.amount?.value ? data.amount : null,
    uomId: parts.amount && data.uomId ? data.uomId : null,
    validFrom: data.validFrom,
    validTo: data.validTo ? data.validTo : null,
  };
}

// Turns a customs value rule's form into what the API takes
export function importValueRulePayload(data: UpdateImportValueRuleFormData): ImportValueRulePayload {
  return {
    includesFreight: data.includesFreight,
    includesInsurance: data.includesInsurance,
    assumedFreightPercent: data.includesFreight ? (data.assumedFreightPercent ?? null) : null,
    assumedInsurancePercent: data.includesInsurance ? (data.assumedInsurancePercent ?? null) : null,
  };
}
