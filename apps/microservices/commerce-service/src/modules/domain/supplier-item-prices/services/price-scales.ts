import Decimal from '@vritti/api-sdk/decimal';
import { type CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { SupplierPriceScale } from '@/db/schema';

// The most quantity breaks one price keeps
export const MAX_PRICE_SCALES = 20;

// A price with its quantity breaks: the unit price below the first break, and each break's from its quantity up
export interface ScaledPrice {
  unitPrice: bigint;
  // What the content costs below the first break, for a price agreed for the content; else null
  contentUnitPrice: bigint | null;
  scales: SupplierPriceScale[];
}

export interface ScaleInput {
  fromQty: number;
  unitPrice: CurrencyAmountDto;
  // What was entered for the content, for a price agreed for the content
  contentUnitPrice?: bigint;
}

interface FieldError {
  field: string;
  message: string;
}

// What one unit costs when this much is ordered, in the supplier item's unit: the price of the highest break the
// quantity reaches, else the price itself (SAP's from-scale)
export function unitPriceAt(price: ScaledPrice, quantity: Decimal.Value): bigint {
  const reached = breakReached(price, quantity);
  return reached ? BigInt(reached.unitPrice) : price.unitPrice;
}

// What the content costs when this much of the supplier item's unit is ordered, null for a price of the goods themselves
export function contentUnitPriceAt(price: ScaledPrice, quantity: Decimal.Value): bigint | null {
  const reached = breakReached(price, quantity);
  if (!reached) return price.contentUnitPrice;
  return reached.contentUnitPrice === null ? null : BigInt(reached.contentUnitPrice);
}

function breakReached(price: ScaledPrice, quantity: Decimal.Value): SupplierPriceScale | undefined {
  const ordered = new Decimal(quantity);
  return price.scales.filter((scale) => ordered.greaterThanOrEqualTo(scale.fromQty)).at(-1);
}

// The lowest and highest unit price a price charges across its breaks; the same when it has none
export function unitPriceRange(price: ScaledPrice): { lowest: bigint; highest: bigint } {
  const all = [price.unitPrice, ...price.scales.map((scale) => BigInt(scale.unitPrice))];
  return {
    lowest: all.reduce((least, next) => (next < least ? next : least)),
    highest: all.reduce((most, next) => (next > most ? next : most)),
  };
}

// The breaks entered for a price as it stores them, lowest quantity first, with what is wrong with them: each in the
// price's currency, above zero, from a quantity above zero that no other break starts at
export function storedScales(
  entered: ScaleInput[],
  currencyCode: string,
): { scales: SupplierPriceScale[]; errors: FieldError[] } {
  const errors: FieldError[] = [];
  if (entered.length > MAX_PRICE_SCALES) {
    errors.push({ field: 'scales', message: `At most ${MAX_PRICE_SCALES} quantity breaks` });
  }
  const seen = new Set<string>();
  const scales = entered.flatMap((scale, index): SupplierPriceScale[] => {
    const field = `scales.${index}`;
    const from = new Decimal(scale.fromQty);
    if (from.lte(0)) {
      errors.push({ field: `${field}.fromQty`, message: 'Must be above zero' });
      return [];
    }
    if (seen.has(from.toString())) {
      errors.push({ field: `${field}.fromQty`, message: 'Another break starts at this quantity' });
      return [];
    }
    seen.add(from.toString());
    if (scale.unitPrice.currency !== currencyCode) {
      errors.push({ field: `${field}.unitPrice`, message: `Must be in ${currencyCode}` });
      return [];
    }
    const unitPrice = majorToMinor(
      scale.unitPrice.value,
      scale.unitPrice.currency as CurrencyCode,
      `${field}.unitPrice`,
    );
    if (unitPrice <= 0n) {
      errors.push({ field: `${field}.unitPrice`, message: 'Must be above zero' });
      return [];
    }
    return [
      {
        fromQty: scale.fromQty,
        unitPrice: unitPrice.toString(),
        contentUnitPrice: scale.contentUnitPrice === undefined ? null : scale.contentUnitPrice.toString(),
      },
    ];
  });
  return { scales: scales.sort((a, b) => new Decimal(a.fromQty).comparedTo(b.fromQty)), errors };
}
