import Decimal from '@vritti/api-sdk/decimal';
import {
  type PriceCalculation,
  PriceCalculationValues,
  type PriceElementKind,
  PriceElementKindValues,
  type PriceElementSource,
  PriceElementSourceValues,
  type PriceScaleBasis,
  PriceScaleBasisValues,
  type PriceScaleType,
  PriceScaleTypeValues,
  type PriceSearchWhat,
  PriceSearchWhatValues,
  type PriceSearchWho,
  PriceSearchWhoValues,
  type PricingSchemeStepKind,
  PricingSchemeStepKindValues,
} from '@/db/schema';

export interface EngineElement {
  id: string;
  name: string;
  kind: PriceElementKind;
  source: PriceElementSource;
  calculation: PriceCalculation;
  scaleBasis: PriceScaleBasis;
  // How its records' scales are read; null when each record says so itself
  scaleType: PriceScaleType | null;
  // Where its records are looked for, most specific first; empty for an element read from the MRP or the cost
  search: { who: PriceSearchWho; what: PriceSearchWhat }[];
}

export interface EngineStep {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  element: EngineElement | null;
  label: string | null;
  // The earlier step a percent is taken of or a subtotal adds from, and the last step of that range when it is one
  fromStepNumber: number | null;
  toStepNumber: number | null;
}

// A record's value from a quantity up, in place of the record's own
export interface EngineScale {
  // Where the scale starts or ends: a quantity in the record's scale unit, or a value in minor units
  level: string;
  amount: bigint | null;
  percent: number | null;
}

export interface EngineRecord {
  id: string;
  priceElementId: string;
  partyId: string | null;
  siteId: string | null;
  priceListId: string | null;
  offeringVariantId: string | null;
  categoryId: string | null;
  // An amount is for `perQuantity` of the unit `uomId`; a percent names neither
  amount: bigint | null;
  percent: number | null;
  perQuantity: string;
  uomId: string | null;
  // The unit the scales' quantities are in; null on a record without scales
  scaleUomId: string | null;
  // How the scales are read when the element leaves it to the record
  scaleType: PriceScaleType | null;
  scales: EngineScale[];
}

// Who is buying and from where, as far as price records can name them
export interface EngineBuyer {
  partyId: string | null;
  siteId: string | null;
  // The price lists the party and the site are in for this catalog
  priceListIds: string[];
}

export interface EngineLine {
  offeringVariantId: string;
  // How many sales units the line holds
  quantity: string;
  // How many of a unit one sales unit comes to, by unit id; a unit the item cannot be converted to is absent
  unitsPerSalesUnit: Map<string, string>;
  // The variant's category and its ancestors, nearest first
  categoryIds: string[];
  // Per sales unit, in the catalog's currency; null when the listing names no MRP or the site has no valuation price
  mrp: bigint | null;
  cost: bigint | null;
}

export interface PricedStep {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  priceElementId: string | null;
  name: string;
  // What a percent was taken of; null for an amount or a subtotal
  basis: bigint | null;
  percent: number | null;
  // The amount the step applied: per sales unit for the MRP and the cost, per the record's own unit and quantity for a
  // record; null for a percent or a subtotal
  rate: bigint | null;
  // What this step added to the line's value for its whole quantity, negative for a discount; a subtotal's own figure
  value: bigint;
  recordId: string | null;
  // The quantity of the one scale that applied; null when the record's own value applied or several scales did
  appliedScaleLevel: string | null;
  // True for a price a later price took the place of: it shows what was found but is not in the unit price
  isReplaced: boolean;
}

// A priced line carries the value of its whole quantity, which is what is charged, and the price per sales unit that
// value comes to, rounded to a minor unit
export type PricedLine =
  | { priced: true; netValue: bigint; unitPrice: bigint; steps: PricedStep[] }
  | { priced: false; reason: string; steps: PricedStep[] };

// A record the line can be priced from: where its amount is per a unit, or its scales are counted in one, the line's
// quantity converts to that unit
function isUsable(element: EngineElement, record: EngineRecord, line: EngineLine): boolean {
  const perUnit = element.calculation === PriceCalculationValues.AMOUNT_PER_UNIT;
  if (perUnit && (record.uomId === null || !line.unitsPerSalesUnit.has(record.uomId))) return false;
  if (record.scales.length === 0 || element.scaleBasis !== PriceScaleBasisValues.QUANTITY) return true;
  return record.scaleUomId !== null && line.unitsPerSalesUnit.has(record.scaleUomId);
}

// The line's quantity counted in another unit; undefined when the item cannot be converted to it
function quantityIn(line: EngineLine, uomId: string | null): Decimal | undefined {
  const factor = uomId === null ? undefined : line.unitsPerSalesUnit.get(uomId);
  return factor === undefined ? undefined : new Decimal(line.quantity).times(factor);
}

// The first usable record an element's search sequence finds for a buyer and a line
export function findRecord(
  element: EngineElement,
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
): EngineRecord | undefined {
  const own = records.filter((record) => record.priceElementId === element.id && isUsable(element, record, line));
  for (const step of element.search) {
    const whats = whatKeys(step.what, line);
    for (const what of whats) {
      const found = own.find((record) => matchesWho(step.who, record, buyer) && matchesWhat(what, record));
      if (found) return found;
    }
  }
  return undefined;
}

// Builds one line's value by running a pricing scheme's steps in number order, each step worked out for the line's
// whole quantity. A line has one price: a later
// price step that finds a value other than zero takes the place of the earlier one, which then counts for nothing
export function priceLine(
  steps: EngineStep[],
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
): PricedLine {
  const ordered = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);
  const priced: PricedStep[] = [];
  const stepValues = new Map<number, bigint>();
  const elementValues = new Map<number, bigint>();
  let running = 0n;
  let activePrice: { stepNumber: number; value: bigint; entry: PricedStep } | undefined;
  const missing: string[] = [];

  for (const step of ordered) {
    if (step.kind === PricingSchemeStepKindValues.SUBTOTAL || !step.element) {
      const ranged = rangeValue(step, stepValues, elementValues);
      const subtotal = ranged === undefined ? running : ranged;
      stepValues.set(step.stepNumber, subtotal);
      priced.push({
        stepNumber: step.stepNumber,
        kind: PricingSchemeStepKindValues.SUBTOTAL,
        priceElementId: null,
        name: step.label ?? '',
        basis: null,
        percent: null,
        rate: null,
        value: subtotal,
        recordId: null,
        appliedScaleLevel: null,
        isReplaced: false,
      });
      continue;
    }

    const element = step.element;
    const record =
      element.source === PriceElementSourceValues.RECORD ? findRecord(element, records, buyer, line) : undefined;
    const outcome = stepValue(element, record, line, rangeValue(step, stepValues, elementValues), running);
    if (!outcome) {
      if (element.kind === PriceElementKindValues.PRICE) missing.push(element.name);
      continue;
    }

    const isPrice = element.kind === PriceElementKindValues.PRICE;
    if (isPrice && activePrice) {
      if (outcome.value === 0n) continue;
      running -= activePrice.value;
      stepValues.set(activePrice.stepNumber, 0n);
      elementValues.set(activePrice.stepNumber, 0n);
      activePrice.entry.isReplaced = true;
    }

    running += outcome.value;
    stepValues.set(step.stepNumber, outcome.value);
    elementValues.set(step.stepNumber, outcome.value);
    const entry: PricedStep = {
      stepNumber: step.stepNumber,
      kind: PricingSchemeStepKindValues.ELEMENT,
      priceElementId: element.id,
      name: element.name,
      basis: outcome.basis,
      percent: outcome.percent,
      rate: outcome.rate,
      value: outcome.value,
      recordId: record ? record.id : null,
      appliedScaleLevel: outcome.appliedScaleLevel,
      isReplaced: false,
    };
    priced.push(entry);
    if (isPrice) activePrice = { stepNumber: step.stepNumber, value: outcome.value, entry };
  }

  if (!activePrice) return { priced: false, reason: `No ${missing.join(' or ')} found for this item.`, steps: priced };
  if (running < 0n) return { priced: false, reason: 'The discounts on this item exceed its price.', steps: priced };
  const unitPrice = new Decimal(running.toString()).div(line.quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return { priced: true, netValue: running, unitPrice: BigInt(unitPrice.toFixed(0)), steps: priced };
}

// What a step is taken of. One step named: that step's value, a subtotal's included. A range named: the price elements
// on the steps from the first to the last added together, subtotals left out because they are sums themselves. None
// named: nothing
function rangeValue(
  step: EngineStep,
  stepValues: Map<number, bigint>,
  elementValues: Map<number, bigint>,
): bigint | undefined {
  const { fromStepNumber, toStepNumber } = step;
  if (fromStepNumber === null) return undefined;
  if (toStepNumber === null || toStepNumber === fromStepNumber) {
    const single = stepValues.get(fromStepNumber);
    return single === undefined ? 0n : single;
  }
  let sum = 0n;
  for (const [stepNumber, value] of elementValues) {
    if (stepNumber >= fromStepNumber && stepNumber <= toStepNumber) sum += value;
  }
  return sum;
}

type StepOutcome = {
  value: bigint;
  basis: bigint | null;
  percent: number | null;
  rate: bigint | null;
  appliedScaleLevel: string | null;
};

// A rate for one unit as the value of a quantity of that unit, rounded half up to a minor unit
function forQuantity(rate: bigint, quantity: Decimal): bigint {
  return BigInt(new Decimal(rate.toString()).times(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}

// What one element step adds to the line's value: its amount for the whole quantity, or its percent of what it names;
// nothing when it has no value to apply
function stepValue(
  element: EngineElement,
  record: EngineRecord | undefined,
  line: EngineLine,
  basis: bigint | undefined,
  running: bigint,
): StepOutcome | undefined {
  const sign = element.kind === PriceElementKindValues.DISCOUNT ? -1n : 1n;
  const salesUnits = new Decimal(line.quantity);
  const perSalesUnit = (rate: bigint): StepOutcome => ({
    value: sign * forQuantity(rate, salesUnits),
    basis: null,
    percent: null,
    rate,
    appliedScaleLevel: null,
  });

  if (element.source === PriceElementSourceValues.MRP) return line.mrp === null ? undefined : perSalesUnit(line.mrp);
  if (element.source === PriceElementSourceValues.COST) return line.cost === null ? undefined : perSalesUnit(line.cost);
  if (!record) return undefined;

  const portions = portionsOf(element, record, line, basis === undefined ? running : basis);
  const appliedScaleLevel = portions.length === 1 && portions[0].scale ? portions[0].scale.level : null;

  if (element.calculation === PriceCalculationValues.PERCENT) {
    const percents = portions.flatMap(({ rate, share }) =>
      rate.percent === null ? [] : [{ percent: rate.percent, share }],
    );
    if (basis === undefined || percents.length !== portions.length) return undefined;
    const share = percents
      .reduce(
        (sum, part) => sum.plus(new Decimal(basis.toString()).times(part.percent).times(part.share)),
        new Decimal(0),
      )
      .div(100)
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    return {
      value: sign * BigInt(share.toFixed(0)),
      basis,
      percent: portions.length === 1 ? portions[0].rate.percent : null,
      rate: null,
      appliedScaleLevel,
    };
  }
  const amounts = portions.flatMap(({ rate, share }) => (rate.amount === null ? [] : [{ amount: rate.amount, share }]));
  if (amounts.length !== portions.length) return undefined;
  const rate = portions.length === 1 ? portions[0].rate.amount : null;
  if (element.calculation === PriceCalculationValues.FIXED_AMOUNT) {
    const fixed = amounts
      .reduce((sum, part) => sum.plus(new Decimal(part.amount.toString()).times(part.share)), new Decimal(0))
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    return { value: sign * BigInt(fixed.toFixed(0)), basis: null, percent: null, rate, appliedScaleLevel };
  }
  const recordUnits = quantityIn(line, record.uomId);
  if (recordUnits === undefined) return undefined;
  const value = amounts
    .reduce(
      (sum, part) => sum.plus(new Decimal(part.amount.toString()).times(recordUnits).times(part.share)),
      new Decimal(0),
    )
    .div(record.perQuantity)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return {
    value: sign * BigInt(value.toFixed(0)),
    basis: null,
    percent: null,
    rate,
    appliedScaleLevel,
  };
}

// What a record's scales are measured against: for a quantity scale the line's quantity in the scale's unit; for a
// value scale the size of the value the step is taken of, or of the price so far when it names none
function heldFor(
  element: EngineElement,
  record: EngineRecord,
  line: EngineLine,
  scaleBase: bigint,
): Decimal | undefined {
  if (element.scaleBasis === PriceScaleBasisValues.QUANTITY) return quantityIn(line, record.scaleUomId);
  if (element.scaleBasis === PriceScaleBasisValues.VALUE) return new Decimal(scaleBase.toString()).abs();
  return undefined;
}

// A part of the line's quantity and the rate it is priced at: the record's own, or one of its scales'
interface Portion {
  rate: { amount: bigint | null; percent: number | null };
  scale: EngineScale | null;
  // The part of the line's whole quantity this rate is for, from 0 to 1
  share: Decimal;
}

// How a record's rates are spread over the line's quantity. Without scales the record's own rate takes it all. A
// from-scale gives it all to the scale starting at the largest quantity reached, the record's own rate below the
// first. A to-scale gives it all to the first scale reaching up to the quantity, the record's own rate above the last.
// A graduated scale prices each stretch of the quantity at the rate of the scale it falls under, and what is above
// the last at the record's own rate
function portionsOf(element: EngineElement, record: EngineRecord, line: EngineLine, scaleBase: bigint): Portion[] {
  const whole: Portion = { rate: record, scale: null, share: new Decimal(1) };
  const scaleType = element.scaleType === null ? record.scaleType : element.scaleType;
  const held = heldFor(element, record, line, scaleBase);
  if (held === undefined || scaleType === null || record.scales.length === 0 || held.lessThanOrEqualTo(0))
    return [whole];

  const scales = [...record.scales].sort((a, b) => new Decimal(a.level).comparedTo(b.level));
  const all = (scale: EngineScale | undefined): Portion[] =>
    scale === undefined ? [whole] : [{ rate: scale, scale, share: new Decimal(1) }];

  if (scaleType === PriceScaleTypeValues.FROM) {
    return all(scales.filter((scale) => new Decimal(scale.level).lessThanOrEqualTo(held)).at(-1));
  }
  if (scaleType === PriceScaleTypeValues.TO) {
    return all(scales.find((scale) => new Decimal(scale.level).greaterThanOrEqualTo(held)));
  }

  const portions: Portion[] = [];
  let covered = new Decimal(0);
  for (const scale of scales) {
    if (covered.greaterThanOrEqualTo(held)) break;
    const upTo = Decimal.min(held, scale.level);
    if (upTo.greaterThan(covered)) portions.push({ rate: scale, scale, share: upTo.minus(covered).div(held) });
    covered = upTo;
  }
  if (covered.lessThan(held)) portions.push({ rate: record, scale: null, share: held.minus(covered).div(held) });
  return portions;
}

function matchesWho(who: PriceSearchWho, record: EngineRecord, buyer: EngineBuyer): boolean {
  switch (who) {
    case PriceSearchWhoValues.CUSTOMER:
      return buyer.partyId !== null && record.partyId === buyer.partyId;
    case PriceSearchWhoValues.SITE:
      return buyer.siteId !== null && record.siteId === buyer.siteId;
    case PriceSearchWhoValues.PRICE_LIST:
      return record.priceListId !== null && buyer.priceListIds.includes(record.priceListId);
    case PriceSearchWhoValues.EVERYONE:
      return record.partyId === null && record.siteId === null && record.priceListId === null;
  }
}

type WhatKey = { offeringVariantId: string | null; categoryId: string | null };

// The item keys one search step tries, in order: the variant, each category from the nearest up, or everything
function whatKeys(what: PriceSearchWhat, line: EngineLine): WhatKey[] {
  switch (what) {
    case PriceSearchWhatValues.ITEM:
      return [{ offeringVariantId: line.offeringVariantId, categoryId: null }];
    case PriceSearchWhatValues.CATEGORY:
      return line.categoryIds.map((categoryId) => ({ offeringVariantId: null, categoryId }));
    case PriceSearchWhatValues.EVERYTHING:
      return [{ offeringVariantId: null, categoryId: null }];
  }
}

function matchesWhat(what: WhatKey, record: EngineRecord): boolean {
  return record.offeringVariantId === what.offeringVariantId && record.categoryId === what.categoryId;
}
