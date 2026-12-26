import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField } from '@vritti/quantum-ui/zod';

export const PriceElementKindValues = { PRICE: 'PRICE', DISCOUNT: 'DISCOUNT', SURCHARGE: 'SURCHARGE' } as const;
export type PriceElementKind = (typeof PriceElementKindValues)[keyof typeof PriceElementKindValues];

export const PriceElementSourceValues = { RECORD: 'RECORD', MRP: 'MRP', COST: 'COST' } as const;
export type PriceElementSource = (typeof PriceElementSourceValues)[keyof typeof PriceElementSourceValues];

export const PriceCalculationValues = {
  PERCENT: 'PERCENT',
  AMOUNT_PER_UNIT: 'AMOUNT_PER_UNIT',
  FIXED_AMOUNT: 'FIXED_AMOUNT',
} as const;
export type PriceCalculation = (typeof PriceCalculationValues)[keyof typeof PriceCalculationValues];

export const PriceScaleBasisValues = { NONE: 'NONE', QUANTITY: 'QUANTITY', VALUE: 'VALUE' } as const;
export type PriceScaleBasis = (typeof PriceScaleBasisValues)[keyof typeof PriceScaleBasisValues];

export const PriceScaleTypeValues = { FROM: 'FROM', TO: 'TO', GRADUATED: 'GRADUATED' } as const;
export type PriceScaleType = (typeof PriceScaleTypeValues)[keyof typeof PriceScaleTypeValues];

export const PriceSearchWhoValues = {
  CUSTOMER: 'CUSTOMER',
  SITE: 'SITE',
  PRICE_LIST: 'PRICE_LIST',
  EVERYONE: 'EVERYONE',
} as const;
export type PriceSearchWho = (typeof PriceSearchWhoValues)[keyof typeof PriceSearchWhoValues];

export const PriceSearchWhatValues = { ITEM: 'ITEM', CATEGORY: 'CATEGORY', EVERYTHING: 'EVERYTHING' } as const;
export type PriceSearchWhat = (typeof PriceSearchWhatValues)[keyof typeof PriceSearchWhatValues];

export const PricingSchemeStepKindValues = { ELEMENT: 'ELEMENT', SUBTOTAL: 'SUBTOTAL' } as const;
export type PricingSchemeStepKind = (typeof PricingSchemeStepKindValues)[keyof typeof PricingSchemeStepKindValues];

export const PRICE_ELEMENT_KIND_LABEL: Record<PriceElementKind, string> = {
  PRICE: 'Price',
  DISCOUNT: 'Discount',
  SURCHARGE: 'Surcharge',
};
export const PRICE_ELEMENT_SOURCE_LABEL: Record<PriceElementSource, string> = {
  RECORD: 'Price records',
  MRP: 'MRP',
  COST: 'Cost',
};
export const PRICE_CALCULATION_LABEL: Record<PriceCalculation, string> = {
  PERCENT: 'Percent',
  AMOUNT_PER_UNIT: 'Amount per unit',
  FIXED_AMOUNT: 'Fixed amount',
};
export const PRICE_SCALE_BASIS_LABEL: Record<PriceScaleBasis, string> = {
  NONE: 'No scales',
  QUANTITY: 'By quantity',
  VALUE: 'By value',
};
export const PRICE_SCALE_TYPE_LABEL: Record<PriceScaleType, string> = {
  FROM: 'From a quantity',
  TO: 'Up to a quantity',
  GRADUATED: 'Graduated',
};
export const PRICE_SEARCH_WHO_LABEL: Record<PriceSearchWho, string> = {
  CUSTOMER: 'One customer',
  SITE: 'One site',
  PRICE_LIST: 'One price list',
  EVERYONE: 'Everyone',
};
export const PRICE_SEARCH_WHAT_LABEL: Record<PriceSearchWhat, string> = {
  ITEM: 'One item',
  CATEGORY: 'One category',
  EVERYTHING: 'Everything',
};

const options = <T extends string>(labels: Record<T, string>) =>
  (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));

export const priceElementKindOptions = options(PRICE_ELEMENT_KIND_LABEL);
export const priceElementSourceOptions = options(PRICE_ELEMENT_SOURCE_LABEL);
export const priceCalculationOptions = options(PRICE_CALCULATION_LABEL);
export const priceScaleBasisOptions = options(PRICE_SCALE_BASIS_LABEL);
export const priceScaleTypeOptions = options(PRICE_SCALE_TYPE_LABEL);
export const priceSearchWhoOptions = options(PRICE_SEARCH_WHO_LABEL);
export const priceSearchWhatOptions = options(PRICE_SEARCH_WHAT_LABEL);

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

export interface PriceSearchStep {
  who: PriceSearchWho;
  what: PriceSearchWhat;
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
      who: z.enum(PriceSearchWhoValues, { error: 'Pick whose records to look at' }),
      what: z.enum(PriceSearchWhatValues, { error: 'Pick what the records are for' }),
    }),
  )
  .min(1, 'Add at least one step')
  .superRefine((steps, context) => {
    const seen = new Set<string>();
    steps.forEach((step, index) => {
      const key = `${step.who}:${step.what}`;
      if (seen.has(key)) {
        context.addIssue({ code: 'custom', path: [index, 'what'], message: 'This step is already in the list' });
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
}

export interface PricingSchemeData {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  steps: PricingSchemeStepData[];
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
      // True for an amount scaled by value, which may name the lines its scale is measured against
      isValueScaled: z.boolean(),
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

export const createPricingSchemeSchema = z.object({
  code: zodCodeField({ max: 50 }),
  name: nameField,
  steps: schemeStepsField,
});
export const updatePricingSchemeSchema = z.object({ name: nameField, steps: schemeStepsField });
export type CreatePricingSchemeFormInput = z.input<typeof createPricingSchemeSchema>;
export type CreatePricingSchemeFormData = z.output<typeof createPricingSchemeSchema>;
export type UpdatePricingSchemeFormInput = z.input<typeof updatePricingSchemeSchema>;
export type UpdatePricingSchemeFormData = z.output<typeof updatePricingSchemeSchema>;
export type PricingSchemeStepFormRow = CreatePricingSchemeFormData['steps'][number];

export interface PricingSchemeStepPayload {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  priceElementId?: string;
  label?: string;
  fromStepNumber?: number;
  toStepNumber?: number;
}
export interface CreatePricingSchemePayload {
  code: string;
  name: string;
  steps: PricingSchemeStepPayload[];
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
export type PriceListSelectSource = 'id' | 'name' | 'code';
export type PriceListSelectSort = 'name';
