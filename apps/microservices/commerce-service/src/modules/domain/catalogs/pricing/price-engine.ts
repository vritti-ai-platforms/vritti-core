import Decimal from '@vritti/api-sdk/decimal';
import {
  type FrozenPriceStep,
  type PriceCalculation,
  PriceCalculationValues,
  type PriceElementKind,
  PriceElementKindValues,
  type PriceElementSource,
  PriceElementSourceValues,
  type PriceKeyField,
  PriceKeyFieldValues,
  type PriceScaleBasis,
  PriceScaleBasisValues,
  type PriceScaleType,
  PriceScaleTypeValues,
  type PricingSchemeStepKind,
  PricingSchemeStepKindValues,
} from '@/db/schema';

// What an amount is per, or a scale counted in: the line's quantity, or what it weighs or fills
export const LineMeasureValues = {
  QUANTITY: 'QUANTITY',
  GROSS_WEIGHT: 'GROSS_WEIGHT',
  NET_WEIGHT: 'NET_WEIGHT',
  VOLUME: 'VOLUME',
} as const;
export type LineMeasure = (typeof LineMeasureValues)[keyof typeof LineMeasureValues];

// What an amount of a calculation is per; undefined for a percent or a fixed amount, which are per nothing
export function measureOfCalculation(calculation: PriceCalculation): LineMeasure | undefined {
  switch (calculation) {
    case PriceCalculationValues.AMOUNT_PER_UNIT:
      return LineMeasureValues.QUANTITY;
    case PriceCalculationValues.AMOUNT_PER_GROSS_WEIGHT:
      return LineMeasureValues.GROSS_WEIGHT;
    case PriceCalculationValues.AMOUNT_PER_NET_WEIGHT:
      return LineMeasureValues.NET_WEIGHT;
    case PriceCalculationValues.AMOUNT_PER_VOLUME:
      return LineMeasureValues.VOLUME;
    default:
      return undefined;
  }
}

// What the scales of a scale basis are counted in; undefined for no scales and for scales by value
export function measureOfScaleBasis(scaleBasis: PriceScaleBasis): LineMeasure | undefined {
  switch (scaleBasis) {
    case PriceScaleBasisValues.QUANTITY:
      return LineMeasureValues.QUANTITY;
    case PriceScaleBasisValues.GROSS_WEIGHT:
      return LineMeasureValues.GROSS_WEIGHT;
    case PriceScaleBasisValues.NET_WEIGHT:
      return LineMeasureValues.NET_WEIGHT;
    case PriceScaleBasisValues.VOLUME:
      return LineMeasureValues.VOLUME;
    default:
      return undefined;
  }
}

// One place an element's records are looked for: the set of fields a record must be keyed by, all of them matching the
// buyer and the line. An exclusive step ends the search when it finds a record; otherwise the later steps are searched
// too and every record found applies
export interface EngineSearchStep {
  keyFields: PriceKeyField[];
  isExclusive: boolean;
}

export interface EngineElement {
  id: string;
  name: string;
  kind: PriceElementKind;
  source: PriceElementSource;
  calculation: PriceCalculation;
  scaleBasis: PriceScaleBasis;
  // How its records' scales are read; null when each record says so itself
  scaleType: PriceScaleType | null;
  // Where its records are looked for, most specific first; empty for an element not read from records
  search: EngineSearchStep[];
}

export interface EngineStep {
  stepNumber: number;
  kind: PricingSchemeStepKind;
  element: EngineElement | null;
  label: string | null;
  // The earlier step a percent is taken of or a subtotal adds from, and the last step of that range when it is one
  fromStepNumber: number | null;
  toStepNumber: number | null;
  // Applied only when entered by hand on a document, never worked out here
  isManual: boolean;
  // The line cannot be priced while this step has no value
  isRequired: boolean;
  // Worked out and shown, and usable as what another step is taken of, but not part of the line's value
  isStatistical: boolean;
}

// How a pricing scheme settles steps that should not all apply together. "Best" is best for the buyer: the lowest
// value
export type EngineExclusionProcedure =
  | 'BEST_WITHIN_ELEMENT'
  | 'LEAST_WITHIN_ELEMENT'
  | 'BEST_BETWEEN_ELEMENTS'
  | 'LEAST_BETWEEN_ELEMENTS'
  | 'BEST_BETWEEN_GROUPS'
  | 'LEAST_BETWEEN_GROUPS'
  | 'EXCLUSIVE';

export interface EngineExclusion {
  procedure: EngineExclusionProcedure;
  // The price elements of the exclusion group
  elementIds: string[];
  // The price elements of the second group, for a procedure that sets two groups against each other
  secondElementIds: string[];
}

// A record's value from a quantity up, in place of the record's own
export interface EngineScale {
  // Where the scale starts or ends: a quantity, weight or volume in the record's scale unit, or a value in minor units
  level: string;
  amount: bigint | null;
  percent: number | null;
}

export interface EngineRecord {
  id: string;
  priceElementId: string;
  // The fields the record is keyed by, in the fields' own order
  keyFields: PriceKeyField[];
  partyId: string | null;
  siteId: string | null;
  priceListId: string | null;
  offeringVariantId: string | null;
  categoryId: string | null;
  taxClassId: string | null;
  // An amount is for `perQuantity` of the unit `uomId`, a unit of quantity, weight or volume as its element is
  // calculated; a percent and a fixed amount name neither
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

// One tax the tax rules charge on a line, as a percent
export interface EngineTaxComponent {
  taxComponentId: string;
  name: string;
  percent: number;
}

// The taxes of one tax group a line's tax class falls under where the line ships from and is supplied; with a price
// limit it is for a price per sales unit up to that limit only. No components is a group that charges nothing
export interface EngineTaxRate {
  maxUnitPrice: bigint | null;
  components: EngineTaxComponent[];
}

export interface EngineLine {
  offeringVariantId: string;
  // The item's tax class; null where it is not known
  taxClassId: string | null;
  // What the tax rules charge on the line, tightest price limit first and the one without a limit last; empty when
  // the rules hold nothing for it or where it ships from is not known
  taxRates: EngineTaxRate[];
  // How many sales units the line holds
  quantity: string;
  // How many of a unit one sales unit comes to, by unit id; a unit the item cannot be converted to is absent
  unitsPerSalesUnit: Map<string, string>;
  // How many of a weight or volume unit one sales unit weighs with its packaging, weighs without it, and fills, by
  // unit id; a unit is absent where the weight or the volume is not known
  measuresPerSalesUnit: Record<Exclude<LineMeasure, 'QUANTITY'>, Map<string, string>>;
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
  // The tax this entry is, for a step worked out from the tax rules, which adds one entry per tax
  taxComponentId: string | null;
  // The quantity of the one scale that applied; null when the record's own value applied or several scales did
  appliedScaleLevel: string | null;
  // True for a price a later price took the place of: it shows what was found but is not in the unit price
  isReplaced: boolean;
  // True for a step shown for information only: its value is not part of the line's value
  isStatistical: boolean;
  // True for a step an exclusion rule left out: it shows what was found but counts for nothing
  isExcluded: boolean;
  // True for a tax: it is part of what is charged but not of the line's value before tax
  isTax: boolean;
}

// A priced line carries, for its whole quantity, its value before tax, its tax and the two together, which is what is
// charged; and the price per sales unit the value before tax comes to, rounded to a minor unit
export type PricedLine =
  | {
      priced: true;
      netValue: bigint;
      taxValue: bigint;
      grossValue: bigint;
      unitPrice: bigint;
      steps: PricedStep[];
    }
  | { priced: false; reason: string; steps: PricedStep[] };

// A record the line can be priced from: where its amount is per a unit, or its scales are counted in one, the line's
// quantity, weight or volume is known in that unit
function isUsable(element: EngineElement, record: EngineRecord, line: EngineLine): boolean {
  const amountPer = measureOfCalculation(element.calculation);
  if (amountPer && countedIn(line, amountPer, record.uomId) === undefined) return false;
  const scaledBy = measureOfScaleBasis(element.scaleBasis);
  if (record.scales.length === 0 || !scaledBy) return true;
  return countedIn(line, scaledBy, record.scaleUomId) !== undefined;
}

// The line's whole quantity, weight or volume counted in a unit; undefined when it is not known in that unit
function countedIn(line: EngineLine, measure: LineMeasure, uomId: string | null): Decimal | undefined {
  const perSalesUnit =
    measure === LineMeasureValues.QUANTITY ? line.unitsPerSalesUnit : line.measuresPerSalesUnit[measure];
  const factor = uomId === null ? undefined : perSalesUnit.get(uomId);
  return factor === undefined ? undefined : new Decimal(line.quantity).times(factor);
}

// The records an element's search sequence finds for a buyer and a line, in the order its steps are searched: one per
// step that finds any, up to and including the first exclusive step that does
export function findRecords(
  element: EngineElement,
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
): EngineRecord[] {
  const own = records.filter((record) => record.priceElementId === element.id && isUsable(element, record, line));
  const found: EngineRecord[] = [];
  for (const step of element.search) {
    const match = closestMatch(step.keyFields, own, buyer, line);
    if (!match) continue;
    found.push(match);
    if (step.isExclusive) break;
  }
  return found;
}

// The record keyed by exactly these fields whose every field matches the buyer and the line; among several, the one
// on the nearest category, then on the buyer's first price list
function closestMatch(
  keyFields: PriceKeyField[],
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
): EngineRecord | undefined {
  let closest: { record: EngineRecord; distance: number } | undefined;
  for (const record of records) {
    if (record.keyFields.length !== keyFields.length) continue;
    if (!keyFields.every((field, index) => record.keyFields[index] === field)) continue;
    let distance = 0;
    let matches = true;
    for (const field of keyFields) {
      const at = positionOf(field, record, buyer, line);
      if (at < 0) {
        matches = false;
        break;
      }
      distance = distance * 1000 + at;
    }
    if (matches && (!closest || distance < closest.distance)) closest = { record, distance };
  }
  return closest?.record;
}

// Where a record's value for a field sits among the values the buyer and the line offer for it, nearest first; -1 when
// it is none of them
function positionOf(field: PriceKeyField, record: EngineRecord, buyer: EngineBuyer, line: EngineLine): number {
  switch (field) {
    case PriceKeyFieldValues.CUSTOMER:
      return buyer.partyId !== null && record.partyId === buyer.partyId ? 0 : -1;
    case PriceKeyFieldValues.SITE:
      return buyer.siteId !== null && record.siteId === buyer.siteId ? 0 : -1;
    case PriceKeyFieldValues.PRICE_LIST:
      return record.priceListId === null ? -1 : buyer.priceListIds.indexOf(record.priceListId);
    case PriceKeyFieldValues.ITEM:
      return record.offeringVariantId === line.offeringVariantId ? 0 : -1;
    case PriceKeyFieldValues.CATEGORY:
      return record.categoryId === null ? -1 : line.categoryIds.indexOf(record.categoryId);
    case PriceKeyFieldValues.ITEM_TAX_CLASS:
      return line.taxClassId !== null && record.taxClassId === line.taxClassId ? 0 : -1;
  }
}

// Builds one line's value by running a pricing scheme's steps in number order, each step worked out for the line's
// whole quantity. A line has one price: a later price step that finds a value other than zero takes the place of the
// earlier one, which then counts for nothing. A manual step is never worked out; a required step without a value
// leaves the line unpriced; a statistical step is shown but not added; an applied record named in `excluded` is shown
// and counts for nothing. A step read from the tax rules adds one entry per tax the rules charge
function run(
  steps: EngineStep[],
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
  excluded: Set<string>,
): PricedLine {
  const ordered = [...steps].sort((a, b) => a.stepNumber - b.stepNumber);
  const priced: PricedStep[] = [];
  const stepValues = new Map<number, bigint>();
  const elementValues = new Map<number, bigint>();
  let running = 0n;
  let activePrice: { stepNumber: number; value: bigint; entry: PricedStep } | undefined;
  const missing: string[] = [];
  const unmet: string[] = [];
  // Tax added on top of the price, and tax worked back out of a price that already holds it
  let taxAdded = 0n;
  let taxIncluded = 0n;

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
        taxComponentId: null,
        appliedScaleLevel: null,
        isReplaced: false,
        isStatistical: false,
        isExcluded: false,
        isTax: false,
      });
      continue;
    }

    if (step.isManual) continue;
    const element = step.element;
    const basis = rangeValue(step, stepValues, elementValues);
    // A step read from records applies every record its search finds, one read from the tax rules every tax they
    // charge, and any other step applies once
    const found = outcomesOf(element, records, buyer, line, basis, running);
    // A tax group that charges nothing still answers the step: the line is taxed, at nothing
    let applied = found !== undefined && element.source === PriceElementSourceValues.TAX_RULES;
    let held = 0n;

    for (const { outcome, recordId, taxComponentId, name } of found === undefined ? [] : found) {
      const isExcluded = excluded.has(entryKey(step.stepNumber, recordId));
      const counts = !step.isStatistical && !isExcluded;
      const isPrice = counts && element.kind === PriceElementKindValues.PRICE;
      if (isPrice && activePrice) {
        if (outcome.value === 0n) continue;
        running -= activePrice.value;
        if (activePrice.stepNumber === step.stepNumber) held -= activePrice.value;
        else {
          stepValues.set(activePrice.stepNumber, 0n);
          elementValues.set(activePrice.stepNumber, 0n);
        }
        activePrice.entry.isReplaced = true;
      }

      applied = true;
      const isTax = element.kind === PriceElementKindValues.TAX;
      const isIncluded = element.calculation === PriceCalculationValues.PERCENT_INCLUDED;
      // A statistical step still holds its value for the steps taken of it; an excluded record holds nothing
      if (!isExcluded) held += outcome.value;
      // A tax worked back out of the price is already in the running value, so it is not added again
      if (counts && !isIncluded) running += outcome.value;
      if (counts && isTax && isIncluded) taxIncluded += outcome.value;
      if (counts && isTax && !isIncluded) taxAdded += outcome.value;
      const entry: PricedStep = {
        stepNumber: step.stepNumber,
        kind: PricingSchemeStepKindValues.ELEMENT,
        priceElementId: element.id,
        name,
        basis: outcome.basis,
        percent: outcome.percent,
        rate: outcome.rate,
        value: outcome.value,
        recordId,
        taxComponentId,
        appliedScaleLevel: outcome.appliedScaleLevel,
        isReplaced: false,
        isStatistical: step.isStatistical,
        isExcluded,
        isTax,
      };
      priced.push(entry);
      if (isPrice) activePrice = { stepNumber: step.stepNumber, value: outcome.value, entry };
    }

    if (!applied) {
      if (step.isRequired) unmet.push(element.name);
      if (element.kind === PriceElementKindValues.PRICE) missing.push(element.name);
      continue;
    }
    stepValues.set(step.stepNumber, held);
    elementValues.set(step.stepNumber, held);
  }

  if (unmet.length > 0) {
    return { priced: false, reason: `${unmet.join(' and ')} must have a value for this item.`, steps: priced };
  }
  if (!activePrice) return { priced: false, reason: `No ${missing.join(' or ')} found for this item.`, steps: priced };
  const taxValue = taxAdded + taxIncluded;
  const netValue = running - taxValue;
  if (netValue < 0n) return { priced: false, reason: 'The discounts on this item exceed its price.', steps: priced };
  const unitPrice = new Decimal(netValue.toString()).div(line.quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return {
    priced: true,
    netValue,
    taxValue,
    grossValue: running,
    unitPrice: BigInt(unitPrice.toFixed(0)),
    steps: priced,
  };
}

// Prices one line. The scheme is run once; where its exclusion rules leave steps out, it is run again without them, so
// every percent and subtotal follows what actually applies
export function priceLine(
  steps: EngineStep[],
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
  exclusions: EngineExclusion[] = [],
): PricedLine {
  const first = run(steps, records, buyer, line, new Set());
  const excluded = excludedEntries(first.steps, exclusions);
  return excluded.size === 0 ? first : run(steps, records, buyer, line, excluded);
}

// What names one applied record of one step, for leaving it out
function entryKey(stepNumber: number, recordId: string | null): string {
  return `${stepNumber}:${recordId === null ? '' : recordId}`;
}

// The applied records the exclusion rules leave out, judged on what each came to. Only those with a value other than
// zero that are part of the price take part; a tie keeps the earlier one
function excludedEntries(priced: PricedStep[], exclusions: EngineExclusion[]): Set<string> {
  const excluded = new Set<string>();
  const keyOf = (entry: PricedStep) => entryKey(entry.stepNumber, entry.recordId);
  const found = (elementIds: string[]) =>
    priced.filter(
      (entry) =>
        entry.priceElementId !== null &&
        elementIds.includes(entry.priceElementId) &&
        entry.value !== 0n &&
        !entry.isStatistical &&
        !entry.isReplaced &&
        !excluded.has(keyOf(entry)),
    );
  const total = (entries: PricedStep[]) => entries.reduce((sum, entry) => sum + entry.value, 0n);
  const drop = (entries: PricedStep[]) => {
    for (const entry of entries) excluded.add(keyOf(entry));
  };
  // Keeps one of the entries, the lowest or the highest value, and drops the rest
  const keepOne = (entries: PricedStep[], best: boolean) => {
    if (entries.length < 2) return;
    const kept = entries.reduce((winner, entry) =>
      (best ? entry.value < winner.value : entry.value > winner.value) ? entry : winner,
    );
    drop(entries.filter((entry) => entry !== kept));
  };

  for (const exclusion of exclusions) {
    const group = found(exclusion.elementIds);
    const second = found(exclusion.secondElementIds);
    switch (exclusion.procedure) {
      case 'BEST_WITHIN_ELEMENT':
      case 'LEAST_WITHIN_ELEMENT':
        for (const elementId of exclusion.elementIds) {
          keepOne(
            group.filter((entry) => entry.priceElementId === elementId),
            exclusion.procedure === 'BEST_WITHIN_ELEMENT',
          );
        }
        break;
      case 'BEST_BETWEEN_ELEMENTS':
      case 'LEAST_BETWEEN_ELEMENTS':
        keepOne(group, exclusion.procedure === 'BEST_BETWEEN_ELEMENTS');
        break;
      case 'BEST_BETWEEN_GROUPS':
      case 'LEAST_BETWEEN_GROUPS': {
        if (group.length === 0 || second.length === 0) break;
        const best = exclusion.procedure === 'BEST_BETWEEN_GROUPS';
        const secondWins = best ? total(second) < total(group) : total(second) > total(group);
        drop(secondWins ? group : second);
        break;
      }
      case 'EXCLUSIVE':
        if (group.length > 0) drop(second);
        break;
    }
  }
  return excluded;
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

// One thing a step adds to the line: a record's value, a tax of the tax rules, or the step's single value
interface FoundOutcome {
  outcome: StepOutcome;
  recordId: string | null;
  taxComponentId: string | null;
  name: string;
}

// Everything one element step adds to the line; undefined when a step read from the tax rules finds no tax group
function outcomesOf(
  element: EngineElement,
  records: EngineRecord[],
  buyer: EngineBuyer,
  line: EngineLine,
  basis: bigint | undefined,
  running: bigint,
): FoundOutcome[] | undefined {
  if (element.source === PriceElementSourceValues.TAX_RULES) return taxOutcomes(element, line, basis);
  const found: (EngineRecord | undefined)[] =
    element.source === PriceElementSourceValues.RECORD ? findRecords(element, records, buyer, line) : [undefined];
  return found.flatMap((record) => {
    const outcome = stepValue(element, record, line, basis, running);
    if (!outcome) return [];
    return [{ outcome, recordId: record ? record.id : null, taxComponentId: null, name: element.name }];
  });
}

// What the tax rules charge on the value a tax step is taken of, one entry per tax, each rounded half up on its own.
// The tax group is the one whose price limit the line's price per sales unit before tax is within. A tax on top is
// its percent of the value; a tax included is the part of the value its percent makes up beside the other taxes
function taxOutcomes(element: EngineElement, line: EngineLine, basis: bigint | undefined): FoundOutcome[] | undefined {
  if (basis === undefined) return undefined;
  const isIncluded = element.calculation === PriceCalculationValues.PERCENT_INCLUDED;
  const value = new Decimal(basis.toString());
  const totalOf = (rate: EngineTaxRate) =>
    rate.components.reduce((sum, component) => sum.plus(component.percent), new Decimal(0));
  const rate = line.taxRates.find((candidate) => {
    if (candidate.maxUnitPrice === null) return true;
    const beforeTax = isIncluded ? value.times(100).div(totalOf(candidate).plus(100)) : value;
    return beforeTax.div(line.quantity).lessThanOrEqualTo(candidate.maxUnitPrice.toString());
  });
  if (!rate) return undefined;
  const divisor = isIncluded ? totalOf(rate).plus(100) : new Decimal(100);
  return rate.components.map((component) => ({
    outcome: {
      value: BigInt(value.times(component.percent).div(divisor).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)),
      basis,
      percent: component.percent,
      rate: null,
      appliedScaleLevel: null,
    },
    recordId: null,
    taxComponentId: component.taxComponentId,
    name: component.name,
  }));
}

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

  if (
    element.calculation === PriceCalculationValues.PERCENT ||
    element.calculation === PriceCalculationValues.PERCENT_INCLUDED
  ) {
    const isIncluded = element.calculation === PriceCalculationValues.PERCENT_INCLUDED;
    const percents = portions.flatMap(({ rate, share }) =>
      rate.percent === null ? [] : [{ percent: rate.percent, share }],
    );
    if (basis === undefined || percents.length !== portions.length) return undefined;
    // A percent on top is the percent of the basis; a percent included is the part of the basis that percent makes up
    const share = percents
      .reduce(
        (sum, part) =>
          sum.plus(
            new Decimal(basis.toString())
              .times(part.percent)
              .times(part.share)
              .div(isIncluded ? new Decimal(100).plus(part.percent) : 100),
          ),
        new Decimal(0),
      )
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
  const amountPer = measureOfCalculation(element.calculation);
  const recordUnits = amountPer ? countedIn(line, amountPer, record.uomId) : undefined;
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

// What a record's scales are measured against: for a scale by quantity, weight or volume, the line's own in the
// scale's unit; for a value scale the size of the value the step is taken of, or of the price so far when it names
// none
function heldFor(
  element: EngineElement,
  record: EngineRecord,
  line: EngineLine,
  scaleBase: bigint,
): Decimal | undefined {
  const scaledBy = measureOfScaleBasis(element.scaleBasis);
  if (scaledBy) return countedIn(line, scaledBy, record.scaleUomId);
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

// A pricing step as a checkout and an order keep it, its amounts written as text
export function freezeStep(step: PricedStep): FrozenPriceStep {
  return {
    stepNumber: step.stepNumber,
    kind: step.kind,
    priceElementId: step.priceElementId,
    name: step.name,
    basis: step.basis === null ? null : step.basis.toString(),
    percent: step.percent,
    rate: step.rate === null ? null : step.rate.toString(),
    value: step.value.toString(),
    recordId: step.recordId,
    taxComponentId: step.taxComponentId,
    isReplaced: step.isReplaced,
    isStatistical: step.isStatistical,
    isExcluded: step.isExcluded,
    isTax: step.isTax,
  };
}
