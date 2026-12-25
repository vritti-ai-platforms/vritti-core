import type { CurrencyAmount } from '@vritti/quantum-ui/format';
import { z, zodCurrencyField } from '@vritti/quantum-ui/zod';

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
}

export const setItemValuationSchema = z.object({
  priceControl: z.enum(PriceControlValues, { error: 'Price control is required' }),
  valuationPrice: zodCurrencyField({ required: 'Valuation price is required', positive: true }),
});
export type SetItemValuationFormInput = z.input<typeof setItemValuationSchema>;
export type SetItemValuationFormData = z.output<typeof setItemValuationSchema>;
