import type { CurrencyAmount } from '@vritti/quantum-ui/format';
import { z, zodCurrencyField } from '@vritti/quantum-ui/zod';
import { type InventoryTracking, InventoryTrackingValues } from './inventory-items';

export const PriceControlValues = { STANDARD: 'STANDARD', MOVING_AVERAGE: 'MOVING_AVERAGE' } as const;
export type PriceControl = (typeof PriceControlValues)[keyof typeof PriceControlValues];

export const PRICE_CONTROL_LABEL: Record<PriceControl, string> = {
  MOVING_AVERAGE: 'Moving average',
  STANDARD: 'Standard price',
};
export const priceControlOptions = (Object.keys(PRICE_CONTROL_LABEL) as PriceControl[]).map((value) => ({
  value,
  label: PRICE_CONTROL_LABEL[value],
}));

export interface ItemValuationData {
  inventoryItemId: string;
  siteId: string;
  priceControl: PriceControl;
  valuationPrice: CurrencyAmount | null;
  // Whether stock leaves at each batch's own cost instead of the valuation price
  valuedPerBatch: boolean;
  stockValue: CurrencyAmount;
}

export const setItemValuationSchema = z.object({
  priceControl: z.enum(PriceControlValues, { error: 'Price control is required' }),
  valuedPerBatch: z.boolean(),
  valuationPrice: zodCurrencyField({ required: 'Valuation price is required', positive: true }),
});

// The price control an item added to a site starts with unless another is asked for
export interface SiteValuationDefault {
  defaultPriceControl: PriceControl;
}

// Why an item cannot be valued per batch, if anything: it has no batches, or it keeps a standard price, which is one
// price for every batch
export function valuedPerBatchBlock(
  tracking: InventoryTracking,
  priceControl: PriceControl | null | undefined,
): string | undefined {
  if (tracking === InventoryTrackingValues.QUANTITY) return 'Only an item tracked by lot or serial number has batches';
  if (priceControl === PriceControlValues.STANDARD) return 'A standard price is one price for every batch';
  return undefined;
}

// How an item is to be valued at a site it is being added to; what is left out follows the legal entity, and a
// standard price has to be given since no receipt sets it
export const startingValuationFields = {
  priceControl: z.enum(PriceControlValues).nullish(),
  valuedPerBatch: z.boolean(),
  valuationPrice: zodCurrencyField({ optional: true }),
};

export interface StartingValuation {
  priceControl?: PriceControl | null;
  valuedPerBatch: boolean;
  valuationPrice?: CurrencyAmount;
}

// The field a starting valuation leaves wrong, if any; a price control left out is the legal entity's, once known
export function startingValuationIssue(
  valuation: StartingValuation,
  defaultPriceControl?: PriceControl,
): { path: 'valuationPrice'; message: string } | null {
  const priceControl = valuation.priceControl ? valuation.priceControl : defaultPriceControl;
  return priceControl === PriceControlValues.STANDARD && !valuation.valuationPrice?.value
    ? { path: 'valuationPrice', message: 'A standard price is needed' }
    : null;
}

// What keeps a starting price typed outside a form from being sent, if anything: none where the legal entity keeps
// standard prices, or one not above zero
export function startingPriceIssue(
  price: CurrencyAmount | undefined,
  defaultPriceControl: PriceControl | undefined,
): string | undefined {
  const result = zodCurrencyField({
    optional: defaultPriceControl !== PriceControlValues.STANDARD,
    required: 'A standard price is needed',
  }).safeParse(price);
  return result.success ? undefined : result.error.issues[0].message;
}

export interface StartingValuationPayload {
  priceControl?: PriceControl;
  valuedPerBatch: boolean;
  valuationPrice?: CurrencyAmount;
}

// The starting valuation alone out of a form's data, as the API takes it
export function startingValuationPayload(valuation: StartingValuation): StartingValuationPayload {
  return {
    ...(valuation.priceControl ? { priceControl: valuation.priceControl } : {}),
    valuedPerBatch: valuation.valuedPerBatch,
    ...(valuation.valuationPrice?.value ? { valuationPrice: valuation.valuationPrice } : {}),
  };
}
export type SetItemValuationFormInput = z.input<typeof setItemValuationSchema>;
export type SetItemValuationFormData = z.output<typeof setItemValuationSchema>;
