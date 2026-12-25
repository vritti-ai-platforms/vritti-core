import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodCodeField, zodNumericField } from '@vritti/quantum-ui/zod';

export const PriceElementKindValues = { PRICE: 'PRICE', DISCOUNT: 'DISCOUNT', SURCHARGE: 'SURCHARGE' } as const;
export type PriceElementKind = (typeof PriceElementKindValues)[keyof typeof PriceElementKindValues];

export const PriceElementSourceValues = { RECORD: 'RECORD', MRP: 'MRP', COST: 'COST' } as const;
export type PriceElementSource = (typeof PriceElementSourceValues)[keyof typeof PriceElementSourceValues];

export const PriceCalculationValues = { PERCENT: 'PERCENT', AMOUNT_PER_UNIT: 'AMOUNT_PER_UNIT' } as const;
export type PriceCalculation = (typeof PriceCalculationValues)[keyof typeof PriceCalculationValues];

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
    priceSearchSequenceId: z.uuid('Search sequence is required').optional(),
  })
  .superRefine((data, context) => {
    if (data.source === PriceElementSourceValues.RECORD && !data.priceSearchSequenceId) {
      context.addIssue({ code: 'custom', path: ['priceSearchSequenceId'], message: 'Search sequence is required' });
    }
  });
export const updatePriceElementSchema = z.object({
  name: nameField,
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
  label: string | null;
  fromStepNumber: number | null;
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

const schemeStepsField = z
  .array(
    z.object({
      stepNumber: zodNumericField({ required: 'Step number is required', integer: true, min: 1, max: 9990 }),
      kind: z.enum(PricingSchemeStepKindValues),
      priceElementId: z.uuid('Price element is required').optional(),
      label: z.string().max(100).optional(),
      fromStepNumber: zodNumericField({ nullable: true, integer: true, min: 1 }).transform((value) =>
        value === null ? undefined : value,
      ),
    }),
  )
  .min(1, 'Add at least one step')
  .superRefine((steps, context) => {
    const numbers = new Set<number>();
    steps.forEach((step, index) => {
      if (numbers.has(step.stepNumber)) {
        context.addIssue({ code: 'custom', path: [index, 'stepNumber'], message: 'Step number already used' });
      }
      numbers.add(step.stepNumber);
      if (step.kind === PricingSchemeStepKindValues.ELEMENT && !step.priceElementId) {
        context.addIssue({ code: 'custom', path: [index, 'priceElementId'], message: 'Price element is required' });
      }
      if (step.kind === PricingSchemeStepKindValues.SUBTOTAL && !step.label) {
        context.addIssue({ code: 'custom', path: [index, 'label'], message: 'Label is required' });
      }
    });
    steps.forEach((step, index) => {
      if (step.fromStepNumber === undefined) return;
      if (!numbers.has(step.fromStepNumber) || step.fromStepNumber >= step.stepNumber) {
        context.addIssue({ code: 'custom', path: [index, 'fromStepNumber'], message: 'Must be an earlier step' });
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
}
export type PricingSchemeSelectSource = 'id' | 'name' | 'code';
export type PricingSchemeSelectSort = 'name';
export type PriceListSelectSource = 'id' | 'name' | 'code';
export type PriceListSelectSort = 'name';
