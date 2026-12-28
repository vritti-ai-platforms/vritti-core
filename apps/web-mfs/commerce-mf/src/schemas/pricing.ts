import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField } from '@vritti/quantum-ui/zod';
import { type StandardMeasure, StandardMeasureValues } from './uom-measures';

export const PriceElementKindValues = {
  PRICE: 'PRICE',
  DISCOUNT: 'DISCOUNT',
  SURCHARGE: 'SURCHARGE',
  TAX: 'TAX',
} as const;
export type PriceElementKind = (typeof PriceElementKindValues)[keyof typeof PriceElementKindValues];

export const PriceElementSourceValues = {
  RECORD: 'RECORD',
  MRP: 'MRP',
  COST: 'COST',
  TAX_RULES: 'TAX_RULES',
} as const;
export type PriceElementSource = (typeof PriceElementSourceValues)[keyof typeof PriceElementSourceValues];

export const PriceCalculationValues = {
  PERCENT: 'PERCENT',
  AMOUNT_PER_UNIT: 'AMOUNT_PER_UNIT',
  FIXED_AMOUNT: 'FIXED_AMOUNT',
  PERCENT_INCLUDED: 'PERCENT_INCLUDED',
  AMOUNT_PER_GROSS_WEIGHT: 'AMOUNT_PER_GROSS_WEIGHT',
  AMOUNT_PER_NET_WEIGHT: 'AMOUNT_PER_NET_WEIGHT',
  AMOUNT_PER_VOLUME: 'AMOUNT_PER_VOLUME',
} as const;
export type PriceCalculation = (typeof PriceCalculationValues)[keyof typeof PriceCalculationValues];

// Whether an element's records hold a percent: one taken of other lines, or one already inside them
export function isPercentCalculation(calculation: PriceCalculation | undefined): boolean {
  return calculation === PriceCalculationValues.PERCENT || calculation === PriceCalculationValues.PERCENT_INCLUDED;
}

export const PriceScaleBasisValues = {
  NONE: 'NONE',
  QUANTITY: 'QUANTITY',
  VALUE: 'VALUE',
  GROSS_WEIGHT: 'GROSS_WEIGHT',
  NET_WEIGHT: 'NET_WEIGHT',
  VOLUME: 'VOLUME',
} as const;
export type PriceScaleBasis = (typeof PriceScaleBasisValues)[keyof typeof PriceScaleBasisValues];

// The kind of unit an amount of a calculation is per: any unit for an amount per unit, a unit of the organization's
// weights or volumes for an amount per weight or volume; none for a percent or a fixed amount
export function unitOfCalculation(calculation: PriceCalculation | undefined): 'ANY' | StandardMeasure | undefined {
  switch (calculation) {
    case PriceCalculationValues.AMOUNT_PER_UNIT:
      return 'ANY';
    case PriceCalculationValues.AMOUNT_PER_GROSS_WEIGHT:
    case PriceCalculationValues.AMOUNT_PER_NET_WEIGHT:
      return StandardMeasureValues.WEIGHT;
    case PriceCalculationValues.AMOUNT_PER_VOLUME:
      return StandardMeasureValues.VOLUME;
    default:
      return undefined;
  }
}

// The kind of unit the scales of a scale basis are counted in; none without scales and for scales by value
export function unitOfScaleBasis(scaleBasis: PriceScaleBasis | undefined): 'ANY' | StandardMeasure | undefined {
  switch (scaleBasis) {
    case PriceScaleBasisValues.QUANTITY:
      return 'ANY';
    case PriceScaleBasisValues.GROSS_WEIGHT:
    case PriceScaleBasisValues.NET_WEIGHT:
      return StandardMeasureValues.WEIGHT;
    case PriceScaleBasisValues.VOLUME:
      return StandardMeasureValues.VOLUME;
    default:
      return undefined;
  }
}

export const PriceScaleTypeValues = { FROM: 'FROM', TO: 'TO', GRADUATED: 'GRADUATED' } as const;
export type PriceScaleType = (typeof PriceScaleTypeValues)[keyof typeof PriceScaleTypeValues];

// What a price record can be keyed by; a search step and a record each name a set of these
export const PriceKeyFieldValues = {
  CUSTOMER: 'CUSTOMER',
  SITE: 'SITE',
  PRICE_LIST: 'PRICE_LIST',
  ITEM: 'ITEM',
  CATEGORY: 'CATEGORY',
  ITEM_TAX_CLASS: 'ITEM_TAX_CLASS',
} as const;
export type PriceKeyField = (typeof PriceKeyFieldValues)[keyof typeof PriceKeyFieldValues];

export const PricingSchemeStepKindValues = { ELEMENT: 'ELEMENT', SUBTOTAL: 'SUBTOTAL' } as const;
export type PricingSchemeStepKind = (typeof PricingSchemeStepKindValues)[keyof typeof PricingSchemeStepKindValues];

export const PRICE_ELEMENT_KIND_LABEL: Record<PriceElementKind, string> = {
  PRICE: 'Price',
  DISCOUNT: 'Discount',
  SURCHARGE: 'Surcharge',
  TAX: 'Tax',
};
export const PRICE_ELEMENT_SOURCE_LABEL: Record<PriceElementSource, string> = {
  RECORD: 'Price records',
  MRP: 'MRP',
  COST: 'Cost',
  TAX_RULES: 'Tax rules',
};
export const PRICE_CALCULATION_LABEL: Record<PriceCalculation, string> = {
  PERCENT: 'Percent',
  AMOUNT_PER_UNIT: 'Amount per unit',
  FIXED_AMOUNT: 'Fixed amount',
  PERCENT_INCLUDED: 'Percent included in the price',
  AMOUNT_PER_GROSS_WEIGHT: 'Amount per gross weight',
  AMOUNT_PER_NET_WEIGHT: 'Amount per net weight',
  AMOUNT_PER_VOLUME: 'Amount per volume',
};
export const PRICE_SCALE_BASIS_LABEL: Record<PriceScaleBasis, string> = {
  NONE: 'No scales',
  QUANTITY: 'By quantity',
  VALUE: 'By value',
  GROSS_WEIGHT: 'By gross weight',
  NET_WEIGHT: 'By net weight',
  VOLUME: 'By volume',
};
// What the scales of a scale basis are counted by, as a heading names it
export const PRICE_SCALE_BASIS_NOUN: Record<Exclude<PriceScaleBasis, 'NONE'>, string> = {
  QUANTITY: 'Quantity',
  VALUE: 'Value',
  GROSS_WEIGHT: 'Gross Weight',
  NET_WEIGHT: 'Net Weight',
  VOLUME: 'Volume',
};
export const PRICE_SCALE_TYPE_LABEL: Record<PriceScaleType, string> = {
  FROM: 'From',
  TO: 'Up to',
  GRADUATED: 'Graduated',
};
export const PRICE_KEY_FIELD_LABEL: Record<PriceKeyField, string> = {
  CUSTOMER: 'Customer',
  SITE: 'Site',
  PRICE_LIST: 'Price list',
  ITEM: 'Item',
  CATEGORY: 'Category',
  ITEM_TAX_CLASS: 'Item tax class',
};
// What a key with no fields means: a record that is for everyone and everything
export const NO_KEY_FIELDS_LABEL = 'Everyone, everything';

// A key's fields in words, in the fields' own order
export function keyFieldsText(keyFields: PriceKeyField[]): string {
  return keyFields.length === 0
    ? NO_KEY_FIELDS_LABEL
    : keyFields.map((field) => PRICE_KEY_FIELD_LABEL[field]).join(' + ');
}

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

export const priceElementKindOptions = options(PRICE_ELEMENT_KIND_LABEL);
export const priceElementSourceOptions = options(PRICE_ELEMENT_SOURCE_LABEL);
export const priceCalculationOptions = options(PRICE_CALCULATION_LABEL);
export const priceScaleBasisOptions = options(PRICE_SCALE_BASIS_LABEL);
export const priceScaleTypeOptions = options(PRICE_SCALE_TYPE_LABEL);
export const priceKeyFieldOptions = options(PRICE_KEY_FIELD_LABEL);

const nameField = z.string({ error: 'Name is required' }).min(1, 'Name is required').max(255);

export interface PriceListData {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
export type PriceListsTableResponse = TableResponse<PriceListData>;

export const createPriceListSchema = z.object({ code: zodCodeField({ max: 50 }), name: nameField });
export const updatePriceListSchema = z.object({ name: nameField });
export type CreatePriceListFormData = z.infer<typeof createPriceListSchema>;
export type UpdatePriceListFormData = z.infer<typeof updatePriceListSchema>;

export interface PriceExclusionGroupData {
  id: string;
  code: string;
  name: string;
  elements: { priceElementId: string; priceElementName: string; priceElementKind: PriceElementKind }[];
  schemeCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}
export type PriceExclusionGroupsTableResponse = TableResponse<PriceExclusionGroupData>;

const exclusionElementsField = z.array(z.uuid()).min(1, 'Pick at least one price element');
export const createPriceExclusionGroupSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: nameField,
  priceElementIds: exclusionElementsField,
});
export const updatePriceExclusionGroupSchema = z.object({ name: nameField, priceElementIds: exclusionElementsField });
export type CreatePriceExclusionGroupFormData = z.infer<typeof createPriceExclusionGroupSchema>;
export type UpdatePriceExclusionGroupFormData = z.infer<typeof updatePriceExclusionGroupSchema>;

export const PriceExclusionProcedureValues = {
  BEST_BETWEEN_ELEMENTS: 'BEST_BETWEEN_ELEMENTS',
  LEAST_BETWEEN_ELEMENTS: 'LEAST_BETWEEN_ELEMENTS',
  BEST_WITHIN_ELEMENT: 'BEST_WITHIN_ELEMENT',
  LEAST_WITHIN_ELEMENT: 'LEAST_WITHIN_ELEMENT',
  BEST_BETWEEN_GROUPS: 'BEST_BETWEEN_GROUPS',
  LEAST_BETWEEN_GROUPS: 'LEAST_BETWEEN_GROUPS',
  EXCLUSIVE: 'EXCLUSIVE',
} as const;
export type PriceExclusionProcedure =
  (typeof PriceExclusionProcedureValues)[keyof typeof PriceExclusionProcedureValues];
export const PRICE_EXCLUSION_PROCEDURE_LABEL: Record<PriceExclusionProcedure, string> = {
  BEST_BETWEEN_ELEMENTS: 'Keep the best one in the group',
  LEAST_BETWEEN_ELEMENTS: 'Keep the least favourable one in the group',
  BEST_WITHIN_ELEMENT: 'Keep the best record of each element',
  LEAST_WITHIN_ELEMENT: 'Keep the least favourable record of each element',
  BEST_BETWEEN_GROUPS: 'Keep the better of two groups',
  LEAST_BETWEEN_GROUPS: 'Keep the less favourable of two groups',
  EXCLUSIVE: 'Drop the second group when the first applies',
};
export const priceExclusionProcedureOptions = options(PRICE_EXCLUSION_PROCEDURE_LABEL);

// The procedures that set a second exclusion group against the first
export const TWO_GROUP_EXCLUSION_PROCEDURES: readonly PriceExclusionProcedure[] = [
  PriceExclusionProcedureValues.BEST_BETWEEN_GROUPS,
  PriceExclusionProcedureValues.LEAST_BETWEEN_GROUPS,
  PriceExclusionProcedureValues.EXCLUSIVE,
];

export interface PriceSearchStep {
  // The fields a record must be keyed by to be found at this step; none means a record for everyone and everything
  keyFields: PriceKeyField[];
  // Whether finding a record here ends the search
  isExclusive: boolean;
}

export interface PriceSearchSequenceData {
  id: string;
  code: string;
  name: string;
  steps: PriceSearchStep[];
  elementCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}
export type PriceSearchSequencesTableResponse = TableResponse<PriceSearchSequenceData>;

const searchStepsField = z
  .array(
    z.object({
      keyFields: z.array(z.enum(PriceKeyFieldValues)),
      isExclusive: z.boolean(),
    }),
  )
  .min(1, 'Add at least one step')
  .superRefine((steps, context) => {
    const seen = new Set<string>();
    steps.forEach((step, index) => {
      const key = [...step.keyFields].sort().join('+');
      if (seen.has(key)) {
        context.addIssue({ code: 'custom', path: [index, 'keyFields'], message: 'This step is already in the list' });
      }
      seen.add(key);
    });
  });

export const createPriceSearchSequenceSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: nameField,
  steps: searchStepsField,
});
export const updatePriceSearchSequenceSchema = z.object({ name: nameField, steps: searchStepsField });
export type CreatePriceSearchSequenceFormData = z.infer<typeof createPriceSearchSequenceSchema>;
export type UpdatePriceSearchSequenceFormData = z.infer<typeof updatePriceSearchSequenceSchema>;

export interface PriceElementData {
  id: string;
  code: string;
  name: string;
  kind: PriceElementKind;
  source: PriceElementSource;
  calculation: PriceCalculation;
  scaleBasis: PriceScaleBasis;
  // How its records' scales are read; null when each record says so itself
  scaleType: PriceScaleType | null;
  priceSearchSequenceId: string | null;
  priceSearchSequenceName: string | null;
  isActive: boolean;
  schemeCount: number;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}
export type PriceElementsTableResponse = TableResponse<PriceElementData>;

export const createPriceElementSchema = z
  .object({
    code: zodCodeField({ max: 50 }),
    name: nameField,
    kind: z.enum(PriceElementKindValues, { error: 'Kind is required' }),
    source: z.enum(PriceElementSourceValues, { error: 'Source is required' }),
    calculation: z.enum(PriceCalculationValues, { error: 'Calculation is required' }),
    scaleBasis: z.enum(PriceScaleBasisValues, { error: 'Scale basis is required' }),
    scaleType: z.enum(PriceScaleTypeValues).optional(),
    priceSearchSequenceId: z.uuid('Search sequence is required').optional(),
  })
  .superRefine((data, context) => {
    if (data.source === PriceElementSourceValues.RECORD && !data.priceSearchSequenceId) {
      context.addIssue({ code: 'custom', path: ['priceSearchSequenceId'], message: 'Search sequence is required' });
    }
  });
export const updatePriceElementSchema = z.object({
  name: nameField,
  scaleBasis: z.enum(PriceScaleBasisValues, { error: 'Scale basis is required' }),
  scaleType: z.enum(PriceScaleTypeValues).optional(),
  priceSearchSequenceId: z.uuid('Search sequence is required').optional(),
});
export type CreatePriceElementFormData = z.infer<typeof createPriceElementSchema>;
export type UpdatePriceElementFormData = z.infer<typeof updatePriceElementSchema>;

export interface PricingSchemeStepData {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  priceElementId: string | null;
  priceElementName: string | null;
  priceElementKind: PriceElementKind | null;
  priceElementSource: PriceElementSource | null;
  priceElementCalculation: PriceCalculation | null;
  priceElementScaleBasis: PriceScaleBasis | null;
  label: string | null;
  fromStepNumber: number | null;
  toStepNumber: number | null;
  isManual: boolean;
  isRequired: boolean;
  isStatistical: boolean;
}

export interface PricingSchemeExclusionData {
  procedure: PriceExclusionProcedure;
  priceExclusionGroupId: string;
  priceExclusionGroupName: string;
  secondPriceExclusionGroupId: string | null;
  secondPriceExclusionGroupName: string | null;
}

export interface PricingSchemeData {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  steps: PricingSchemeStepData[];
  // The exclusion rules, in the order they are applied
  exclusions: PricingSchemeExclusionData[];
  createdAt: string;
  updatedAt: string;
}
export type PricingSchemesTableResponse = TableResponse<PricingSchemeData>;

// Step numbers go up in tens, in the order of the rows, so a percent step can name the row it is taken from
export const PRICING_SCHEME_STEP_GAP = 10;

// A step row of the scheme form. `key` names the row itself, so `fromKey` and `toKey` keep pointing at the same rows
// when rows are dragged: the line a percent is taken of or a subtotal adds from, and the last line of that range. The
// name, the type and the percent flag follow the picked element
const schemeStepsField = z
  .array(
    z.object({
      key: z.string(),
      kind: z.enum(PricingSchemeStepKindValues),
      priceElementId: z.uuid('Price element is required').optional(),
      priceElementName: z.string().optional(),
      priceElementKind: z.enum(PriceElementKindValues).optional(),
      isPercent: z.boolean(),
      // True for a tax worked back out of a price that already includes it
      isIncluded: z.boolean(),
      // True for an amount scaled by value, which may name the lines its scale is measured against
      isValueScaled: z.boolean(),
      // Entered by hand on a document; must have a value; shown for information only
      isManual: z.boolean(),
      isRequired: z.boolean(),
      isStatistical: z.boolean(),
      label: z.string().max(100).optional(),
      fromKey: z.string().optional(),
      toKey: z.string().optional(),
    }),
  )
  .min(1, 'Add at least one line')
  .superRefine((steps, context) => {
    steps.forEach((step, index) => {
      const above = steps.slice(0, index);
      const fromIndex = above.findIndex((earlier) => earlier.key === step.fromKey);
      const toIndex = above.findIndex((earlier) => earlier.key === step.toKey);
      if (step.fromKey && fromIndex < 0) {
        context.addIssue({ code: 'custom', path: [index, 'fromKey'], message: 'Must be a line above this one' });
      }
      if (step.toKey && !step.fromKey) {
        context.addIssue({ code: 'custom', path: [index, 'toKey'], message: 'Pick the first line of the range' });
      } else if (step.toKey && (toIndex < 0 || toIndex < fromIndex)) {
        context.addIssue({ code: 'custom', path: [index, 'toKey'], message: 'Must be below the first line' });
      }

      if (step.kind === PricingSchemeStepKindValues.SUBTOTAL) {
        if (!step.label) context.addIssue({ code: 'custom', path: [index, 'label'], message: 'Label is required' });
        return;
      }
      if (!step.priceElementId) {
        context.addIssue({ code: 'custom', path: [index, 'priceElementId'], message: 'Price element is required' });
      } else if (above.some((earlier) => earlier.priceElementId === step.priceElementId)) {
        context.addIssue({ code: 'custom', path: [index, 'priceElementId'], message: 'Already on a line above' });
      }
      if (step.isPercent && !step.fromKey) {
        context.addIssue({ code: 'custom', path: [index, 'fromKey'], message: 'Pick what the percent is taken of' });
      }
    });
  });

export const MAX_PRICING_SCHEME_EXCLUSIONS = 20;

// A scheme's exclusion rules: each weighs the price elements of one group, or sets two different groups against each
// other
const schemeExclusionsField = z
  .array(
    z.object({
      procedure: z.enum(PriceExclusionProcedureValues),
      priceExclusionGroupId: z.uuid('Exclusion group is required').optional(),
      secondPriceExclusionGroupId: z.uuid().optional(),
    }),
  )
  .max(MAX_PRICING_SCHEME_EXCLUSIONS, `At most ${MAX_PRICING_SCHEME_EXCLUSIONS} exclusion rules`)
  .superRefine((exclusions, context) => {
    exclusions.forEach((exclusion, index) => {
      if (!exclusion.priceExclusionGroupId) {
        context.addIssue({
          code: 'custom',
          path: [index, 'priceExclusionGroupId'],
          message: 'Exclusion group is required',
        });
      }
      if (!TWO_GROUP_EXCLUSION_PROCEDURES.includes(exclusion.procedure)) return;
      if (!exclusion.secondPriceExclusionGroupId) {
        context.addIssue({
          code: 'custom',
          path: [index, 'secondPriceExclusionGroupId'],
          message: 'Second group is required',
        });
      } else if (exclusion.secondPriceExclusionGroupId === exclusion.priceExclusionGroupId) {
        context.addIssue({
          code: 'custom',
          path: [index, 'secondPriceExclusionGroupId'],
          message: 'Pick a different group',
        });
      }
    });
  });

export const createPricingSchemeSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: nameField,
  steps: schemeStepsField,
  exclusions: schemeExclusionsField,
});
export const updatePricingSchemeSchema = z.object({
  name: nameField,
  steps: schemeStepsField,
  exclusions: schemeExclusionsField,
});
export type CreatePricingSchemeFormInput = z.input<typeof createPricingSchemeSchema>;
export type CreatePricingSchemeFormData = z.output<typeof createPricingSchemeSchema>;
export type UpdatePricingSchemeFormInput = z.input<typeof updatePricingSchemeSchema>;
export type UpdatePricingSchemeFormData = z.output<typeof updatePricingSchemeSchema>;
export type PricingSchemeStepFormRow = CreatePricingSchemeFormData['steps'][number];
export type PricingSchemeExclusionFormRow = CreatePricingSchemeFormData['exclusions'][number];

export interface PricingSchemeStepPayload {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  priceElementId?: string;
  label?: string;
  fromStepNumber?: number;
  toStepNumber?: number;
  isManual: boolean;
  isRequired: boolean;
  isStatistical: boolean;
}
export interface PricingSchemeExclusionPayload {
  procedure: PriceExclusionProcedure;
  priceExclusionGroupId: string;
  secondPriceExclusionGroupId?: string;
}
export interface CreatePricingSchemePayload {
  code: string;
  name: string;
  steps: PricingSchemeStepPayload[];
  exclusions: PricingSchemeExclusionPayload[];
}
export type UpdatePricingSchemePayload = Omit<CreatePricingSchemePayload, 'code'>;

export interface PricingCreated {
  id: string;
  code: string;
}

export type PriceSearchSequenceSelectSource = 'id' | 'name' | 'code';
export type PriceSearchSequenceSelectSort = 'name';
export type PriceElementSelectSource = 'id' | 'name' | 'code';
export type PriceElementSelectSort = 'name';
export interface PriceElementSelectFields {
  kind: PriceElementKind;
  source: PriceElementSource;
  calculation: PriceCalculation;
  scaleBasis: PriceScaleBasis;
  scaleType: PriceScaleType | null;
}
export type PricingSchemeSelectSource = 'id' | 'name' | 'code';
export type PricingSchemeSelectSort = 'name';
export type PriceExclusionGroupSelectSource = 'id' | 'name' | 'code';
export type PriceExclusionGroupSelectSort = 'name';
export type PriceListSelectSource = 'id' | 'name' | 'code';
export type PriceListSelectSort = 'name';
