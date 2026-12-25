import Decimal from '@vritti/api-sdk/decimal';
import {
  type PriceCalculation,
  PriceCalculationValues,
  type PriceElementKind,
  PriceElementKindValues,
  type PriceElementSource,
  PriceElementSourceValues,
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
  // Where its records are looked for, most specific first; empty for an element read from the MRP or the cost
  search: { who: PriceSearchWho; what: PriceSearchWhat }[];
}

export interface EngineStep {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  element: EngineElement | null;
  label: string | null;
  fromStepNumber: number | null;
}

export interface EngineRecord {
  id: string;
  priceElementId: string;
  partyId: string | null;
  siteId: string | null;
  priceListId: string | null;
  offeringVariantId: string | null;
  categoryId: string | null;
  amount: bigint | null;
  percent: number | null;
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
  // What this step added to the price, negative for a discount; a subtotal's own running total
  value: bigint;
  recordId: string | null;
}

export type PricedLine =
  | { priced: true; unitPrice: bigint; steps: PricedStep[] }
  | { priced: false; reason: string; steps: PricedStep[] };

// The first record an element's search sequence finds for a buyer and a line
export function findRecord(
  element: EngineElement,
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
): EngineRecord | undefined {
  const own = records.filter((record) => record.priceElementId === element.id);
  for (const step of element.search) {
    const whats = whatKeys(step.what, line);
    for (const what of whats) {
      const found = own.find((record) => matchesWho(step.who, record, buyer) && matchesWhat(what, record));
      if (found) return found;
    }
  }
  return undefined;
}

// Builds one line's unit price by running a pricing scheme's steps in number order
export function priceLine(
  steps: EngineStep[],
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
): PricedLine {
  const ordered = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);
  const priced: PricedStep[] = [];
  const stepValues = new Map<number, bigint>();
  let running = 0n;
  let hasPrice = false;
  const missing: string[] = [];

  for (const step of ordered) {
    if (step.kind === PricingSchemeStepKindValues.SUBTOTAL || !step.element) {
      stepValues.set(step.stepNumber, running);
      priced.push({
        stepNumber: step.stepNumber,
        kind: PricingSchemeStepKindValues.SUBTOTAL,
        priceElementId: null,
        name: step.label ?? '',
        basis: null,
        percent: null,
        value: running,
        recordId: null,
      });
      continue;
    }

    const element = step.element;
    const record =
      element.source === PriceElementSourceValues.RECORD ? findRecord(element, records, buyer, line) : undefined;
    const outcome = stepValue(
      element,
      record,
      line,
      step.fromStepNumber === null ? undefined : stepValues.get(step.fromStepNumber),
    );
    if (!outcome) {
      if (element.kind === PriceElementKindValues.PRICE) missing.push(element.name);
      continue;
    }

    if (element.kind === PriceElementKindValues.PRICE) hasPrice = true;
    running += outcome.value;
    stepValues.set(step.stepNumber, outcome.value);
    priced.push({
      stepNumber: step.stepNumber,
      kind: PricingSchemeStepKindValues.ELEMENT,
      priceElementId: element.id,
      name: element.name,
      basis: outcome.basis,
      percent: outcome.percent,
      value: outcome.value,
      recordId: record ? record.id : null,
    });
  }

  if (!hasPrice) return { priced: false, reason: `No ${missing.join(' or ')} found for this item.`, steps: priced };
  if (running < 0n) return { priced: false, reason: 'The discounts on this item exceed its price.', steps: priced };
  return { priced: true, unitPrice: running, steps: priced };
}

// What one element step adds: its amount, or its percent of the step it names; nothing when it has no value to apply
function stepValue(
  element: EngineElement,
  record: EngineRecord | undefined,
  line: EngineLine,
  basis: bigint | undefined,
): { value: bigint; basis: bigint | null; percent: number | null } | undefined {
  const sign = element.kind === PriceElementKindValues.DISCOUNT ? -1n : 1n;

  if (element.source === PriceElementSourceValues.MRP) {
    return line.mrp === null ? undefined : { value: line.mrp, basis: null, percent: null };
  }
  if (element.source === PriceElementSourceValues.COST) {
    return line.cost === null ? undefined : { value: line.cost, basis: null, percent: null };
  }
  if (!record) return undefined;

  if (element.calculation === PriceCalculationValues.PERCENT) {
    if (record.percent === null || basis === undefined) return undefined;
    const share = new Decimal(basis.toString())
      .times(record.percent)
      .div(100)
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    return { value: sign * BigInt(share.toFixed(0)), basis, percent: record.percent };
  }
  if (record.amount === null) return undefined;
  return { value: sign * record.amount, basis: null, percent: null };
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
