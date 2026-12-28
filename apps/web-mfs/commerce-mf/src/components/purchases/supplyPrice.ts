import type { InternalSupplyPrice } from '@/schemas/purchases';
import { InternalSupplyPriceKindValues } from '@/schemas/purchases';

// What the price of an item from one of our own sites is, for beside it
export const SUPPLY_PRICE_LABEL: Record<Exclude<InternalSupplyPrice['kind'], 'NONE'>, string> = {
  [InternalSupplyPriceKindValues.CATALOG]: 'Catalog, set when released',
  [InternalSupplyPriceKindValues.COST]: 'Cost price, no invoice',
};
