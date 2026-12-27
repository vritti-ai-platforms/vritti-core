import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import { type InventoryTracking, InventoryTrackingValues, type PriceControl, PriceControlValues } from '@/db/schema';

// How an item is to be valued at a site, as asked for when the site starts to carry it; what is left out follows the
// legal entity
export interface AskedValuation {
  priceControl?: PriceControl;
  valuedPerBatch?: boolean;
  valuationPrice?: CurrencyAmountDto;
}

// How the legal entity values what its sites start to carry, and the currency it values in
export interface LegalEntityValuation {
  defaultPriceControl: PriceControl;
  currencyCode: string;
}

export interface StartingValuation {
  priceControl: PriceControl;
  valuedPerBatch: boolean;
  valuationPrice: bigint | null;
}

interface FieldError {
  field: string;
  message: string;
}

// The fields that keep an item from being valued per batch: one with no batches to value, or one kept at a standard
// price, which is one price for every batch
export function perBatchErrors(priceControl: PriceControl, tracking: InventoryTracking): FieldError[] {
  const errors: FieldError[] = [];
  if (priceControl !== PriceControlValues.MOVING_AVERAGE) {
    errors.push({ field: 'priceControl', message: 'Must be Moving Average when valued per batch' });
  }
  if (tracking === InventoryTrackingValues.QUANTITY) {
    errors.push({ field: 'valuedPerBatch', message: 'The item is not tracked by lot or serial number' });
  }
  return errors;
}

// What an item starts valued as at a site, with the fields that are wrong: a standard price has to be given, since no
// receipt sets it; a moving average may start with none and take its first receipt's
export function startingValuationOf(
  asked: AskedValuation,
  tracking: InventoryTracking,
  legalEntity: LegalEntityValuation,
): { valuation: StartingValuation; errors: FieldError[] } {
  const priceControl = asked.priceControl ?? legalEntity.defaultPriceControl;
  const valuedPerBatch = asked.valuedPerBatch === true;
  const errors = valuedPerBatch ? perBatchErrors(priceControl, tracking) : [];
  let valuationPrice: bigint | null = null;
  if (asked.valuationPrice) {
    if (asked.valuationPrice.currency !== legalEntity.currencyCode) {
      errors.push({ field: 'valuationPrice', message: `Must be in ${legalEntity.currencyCode}` });
    } else {
      valuationPrice = majorToMinor(asked.valuationPrice.value, asked.valuationPrice.currency, 'valuationPrice');
      if (valuationPrice <= 0n) errors.push({ field: 'valuationPrice', message: 'Must be above zero' });
    }
  } else if (priceControl === PriceControlValues.STANDARD) {
    errors.push({ field: 'valuationPrice', message: 'A standard price is needed' });
  }
  return { valuation: { priceControl, valuedPerBatch, valuationPrice }, errors };
}
