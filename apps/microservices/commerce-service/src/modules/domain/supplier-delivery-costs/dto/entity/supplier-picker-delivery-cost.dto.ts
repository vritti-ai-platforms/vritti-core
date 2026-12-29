import { CurrencyAmountDto } from '@vritti/api-sdk/money';

// What a supplier's delivery costs add to an item at the quantity asked for: freight, insurance and customs charged on
// the line — in all and for one unit — and the price of one unit with them. A cost charged once for a whole order is
// named apart, since its share depends on what else the order holds
export class SupplierPickerDeliveryCostDto {
  lineCost: CurrencyAmountDto;
  unitCost: CurrencyAmountDto;
  landedUnitPrice: CurrencyAmountDto;
  // The amounts charged once for a whole order, in all; null when there are none
  wholeOrderCost: CurrencyAmountDto | null;
  // Whether a cost charged per quantity is in a unit the item can't be counted in, and so is left out
  hasUncountedCost: boolean;
  // The currencies of costs left out because the organization keeps no rate from them on the day
  unratedCurrencyCodes: string[];
}
