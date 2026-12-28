import type { CurrencyAmountDto } from '@vritti/api-sdk/money';

export const InternalSupplyPriceKindValues = { CATALOG: 'CATALOG', COST: 'COST', NONE: 'NONE' } as const;

// What one unit of an item from one of our sites comes to: its catalog's price where an invoice follows, what the site
// values it at where none does, or why neither can be told
export type InternalSupplyPriceDto =
  | { kind: typeof InternalSupplyPriceKindValues.CATALOG; unitPrice: CurrencyAmountDto }
  | { kind: typeof InternalSupplyPriceKindValues.COST; unitPrice: CurrencyAmountDto }
  | { kind: typeof InternalSupplyPriceKindValues.NONE; reason: string };
