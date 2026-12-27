import type { CurrencyAmount } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z } from '@vritti/quantum-ui/zod';
import { type PriceControl, PriceControlValues } from './item-valuation';

// How a period-end run values the stock on hand: from the latest receipts back, or at the lower of its book value and
// the price it was last received at
export const ValuationRunMethodValues = { FIFO: 'FIFO', LOWEST_VALUE: 'LOWEST_VALUE' } as const;
export type ValuationRunMethod = (typeof ValuationRunMethodValues)[keyof typeof ValuationRunMethodValues];

export const VALUATION_RUN_METHOD_LABEL: Record<ValuationRunMethod, string> = {
  FIFO: 'First in, first out',
  LOWEST_VALUE: 'Lowest value',
};

export const valuationRunMethodOptions = [
  {
    value: ValuationRunMethodValues.FIFO,
    label: VALUATION_RUN_METHOD_LABEL.FIFO,
    description: 'Stock on hand is what came in last, valued from the latest receipt back',
  },
  {
    value: ValuationRunMethodValues.LOWEST_VALUE,
    label: VALUATION_RUN_METHOD_LABEL.LOWEST_VALUE,
    description: 'The lower of the book value and the price each item was last received at',
  },
];

export interface ValuationSettings {
  defaultPriceControl: PriceControl;
  reportsFifo: boolean;
}

export interface ValuationRun {
  id: string;
  siteId: string;
  siteName: string;
  siteCode: string;
  method: ValuationRunMethod;
  itemCount: number;
  bookValue: CurrencyAmount;
  runValue: CurrencyAmount;
  difference: CurrencyAmount;
  createdAt: string;
}

export interface ValuationRunItem {
  id: string;
  inventoryItemId: string;
  inventoryItemName: string;
  inventoryItemSku: string | null;
  uomSymbol: string;
  onHand: number;
  bookValue: CurrencyAmount;
  runValue: CurrencyAmount;
  difference: CurrencyAmount;
  uncoveredQuantity: number;
}

export type ValuationRunsTableResponse = TableResponse<ValuationRun>;
export type ValuationRunItemsTableResponse = TableResponse<ValuationRunItem>;

export interface ValuationRunCreated {
  id: string;
}

export const valuationSettingsSchema = z.object({
  defaultPriceControl: z.enum(PriceControlValues, { error: 'Price control is required' }),
  reportsFifo: z.boolean(),
});
export type ValuationSettingsFormData = z.infer<typeof valuationSettingsSchema>;

export const createValuationRunSchema = z.object({
  siteId: z.uuid('Site is required'),
  method: z.enum(ValuationRunMethodValues, { error: 'Method is required' }),
});
export type CreateValuationRunFormData = z.infer<typeof createValuationRunSchema>;
