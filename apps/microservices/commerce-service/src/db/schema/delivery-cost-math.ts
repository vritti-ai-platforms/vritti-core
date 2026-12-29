import Decimal from '@vritti/api-sdk/decimal';
import { allocateByWeight, type CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import type { DeliveryCostScale } from './delivery-costs';
import {
  type CostDistributionMethod,
  CostDistributionMethodValues,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
} from './enums';
import { convertMinorAt, type ExchangeRatio } from './exchange-ratio';
import { figureUnitsIn, type StandardMeasure, StandardMeasureValues } from './standard-units';

// The most breaks one delivery cost keeps
export const MAX_DELIVERY_COST_SCALES = 20;

// How a delivery cost is charged: its rate below the first break — an amount in minor units, or a percentage — and
// each break's rate from its start up
export interface DeliveryCostRule {
  calculation: DeliveryCostCalculation;
  wholeOrder: boolean;
  distribution: CostDistributionMethod | null;
  amount: bigint | null;
  percent: Decimal.Value | null;
  scales: DeliveryCostScale[];
}

// Whether a delivery cost is an amount for each one of a unit: of the quantity ordered, or of what it weighs with or
// without its packaging, or fills (SAP's quantity, gross weight, net weight and volume calculation types)
export function isPerUnitDeliveryCost(calculation: DeliveryCostCalculation): boolean {
  return calculation !== DeliveryCostCalculationValues.FIXED && calculation !== DeliveryCostCalculationValues.PERCENT;
}

// What an item lacks when a line of it can't be charged a delivery cost for each one of a unit
export const MissingCostBasisValues = {
  WEIGHT: 'WEIGHT',
  NET_WEIGHT: 'NET_WEIGHT',
  VOLUME: 'VOLUME',
  CONVERSION: 'CONVERSION',
} as const;

export type MissingCostBasis = (typeof MissingCostBasisValues)[keyof typeof MissingCostBasisValues];

// What a line has to have to be charged a delivery cost for each one of a unit; nothing for any other cost
export function deliveryCostBasisNeeded(calculation: DeliveryCostCalculation): MissingCostBasis | null {
  switch (calculation) {
    case DeliveryCostCalculationValues.PER_GROSS_WEIGHT:
      return MissingCostBasisValues.WEIGHT;
    case DeliveryCostCalculationValues.PER_NET_WEIGHT:
      return MissingCostBasisValues.NET_WEIGHT;
    case DeliveryCostCalculationValues.PER_VOLUME:
      return MissingCostBasisValues.VOLUME;
    case DeliveryCostCalculationValues.PER_QUANTITY:
      return MissingCostBasisValues.CONVERSION;
    default:
      return null;
  }
}

// What the unit of a delivery cost charged by weight or volume has to measure; nothing for any other cost
export function deliveryCostMeasure(calculation: DeliveryCostCalculation): StandardMeasure | null {
  switch (calculation) {
    case DeliveryCostCalculationValues.PER_GROSS_WEIGHT:
    case DeliveryCostCalculationValues.PER_NET_WEIGHT:
      return StandardMeasureValues.WEIGHT;
    case DeliveryCostCalculationValues.PER_VOLUME:
      return StandardMeasureValues.VOLUME;
    default:
      return null;
  }
}

// What is wrong with the unit picked for a delivery cost, if anything: it has to exist, and weigh or fill when the
// cost is charged by weight or volume
export function deliveryCostUnitError(
  calculation: DeliveryCostCalculation,
  unit: { measure: string | null } | undefined,
): string | null {
  if (!unit) return 'Unit not found';
  const measure = deliveryCostMeasure(calculation);
  if (measure === null || unit.measure === measure) return null;
  return measure === StandardMeasureValues.WEIGHT ? 'Pick a unit of weight' : 'Pick a unit of volume';
}

// What an item's line weighs and fills: one stock unit of the item in grams and millilitres, and one of the line's
// unit where that pack keeps figures of its own, with how many stock units the pack holds
export interface LineMeasureFigures {
  weight: Decimal.Value | null;
  netWeight: Decimal.Value | null;
  volume: Decimal.Value | null;
  packWeight: Decimal.Value | null;
  packVolume: Decimal.Value | null;
  stockUnitsPerPack: Decimal.Value | null;
}

// A delivery cost's unit as an item meets it: how many stock units of the item one of it comes to — null when the
// item can't be counted in it — and what it measures, with its size in its measure's main unit
export interface DeliveryCostUnit {
  stockUnitsPerUnit: Decimal.Value | null;
  measure: string | null;
  baseUomQty: number;
  uomQty: number;
}

// How many of a delivery cost's unit a quantity of stock comes to for the way the cost is charged: counted in the
// unit, or weighed or measured in it from the item's figures (the pack's own weight with packaging and volume first).
// Null when the item can't be counted in the unit or does not keep the figure
export function deliveryCostUnitQuantity(
  calculation: DeliveryCostCalculation,
  stockQuantity: Decimal.Value,
  unit: DeliveryCostUnit,
  figures: LineMeasureFigures,
): Decimal | null {
  if (calculation === DeliveryCostCalculationValues.PER_QUANTITY) {
    return unit.stockUnitsPerUnit === null ? null : new Decimal(stockQuantity).dividedBy(unit.stockUnitsPerUnit);
  }
  if (unit.measure === null || unit.measure !== deliveryCostMeasure(calculation)) return null;
  const ofPack = (figure: Decimal.Value | null) =>
    figure === null || figures.stockUnitsPerPack === null
      ? null
      : new Decimal(figure).dividedBy(figures.stockUnitsPerPack);
  const perStockUnit =
    calculation === DeliveryCostCalculationValues.PER_GROSS_WEIGHT
      ? (ofPack(figures.packWeight) ?? figures.weight)
      : calculation === DeliveryCostCalculationValues.PER_NET_WEIGHT
        ? figures.netWeight
        : (ofPack(figures.packVolume) ?? figures.volume);
  if (perStockUnit === null) return null;
  const unitSize = figureUnitsIn(unit);
  return new Decimal(stockQuantity).times(perStockUnit).dividedBy(unitSize);
}

// An order line a delivery cost is charged on: its goods value, what it orders in stock units with its free goods,
// and that in the cost's unit when the cost is charged per unit — null when the item can't be counted or measured in it
export interface DeliveryCostLine {
  id: string;
  value: bigint;
  quantity: Decimal.Value;
  unitQuantity: Decimal.Value | null;
}

// What a line takes of a delivery cost; a cost for each one of a unit has no basis quantity while the line can't be
// counted in it, and what it comes to is then not known rather than nothing
export interface DeliveryCostShare {
  lineId: string;
  basisQuantity: string | null;
  value: bigint;
}

// The rate a delivery cost charges at a basis — a quantity of its unit, or a goods value: that of the highest break
// the basis reaches, else its own (SAP's from-scale)
export function deliveryCostRateAt(rule: DeliveryCostRule, basis: Decimal.Value): Decimal {
  const reached = rule.scales.filter((scale) => new Decimal(basis).greaterThanOrEqualTo(scale.from)).at(-1);
  if (reached) return new Decimal(reached.rate);
  const own = rule.calculation === DeliveryCostCalculationValues.PERCENT ? rule.percent : rule.amount;
  return new Decimal(own === null ? 0 : own.toString());
}

// A delivery cost agreed in one currency as it is charged in another: its amounts and the goods values its breaks start
// at converted at the ratio, each rounded once; percentages and quantities stay as they are
export function deliveryCostRuleIn<TRule extends DeliveryCostRule>(
  rule: TRule,
  from: string,
  to: string,
  ratio: ExchangeRatio,
): TRule {
  if (from === to) return rule;
  const converted = (minor: string) => convertMinorAt(BigInt(minor), from, to, ratio).toString();
  const isPercent = rule.calculation === DeliveryCostCalculationValues.PERCENT;
  const startsAtQuantity = isPerUnitDeliveryCost(rule.calculation);
  return {
    ...rule,
    amount: rule.amount === null ? null : convertMinorAt(rule.amount, from, to, ratio),
    scales: rule.scales.map((scale) => ({
      from: startsAtQuantity ? scale.from : converted(scale.from),
      rate: isPercent ? scale.rate : converted(scale.rate),
    })),
  };
}

// Whether a delivery cost agreed in one currency needs a rate to be charged in another: a plain percentage of the
// goods does not
export function deliveryCostNeedsRate(rule: DeliveryCostRule, from: string, to: string): boolean {
  if (from === to) return false;
  return rule.calculation !== DeliveryCostCalculationValues.PERCENT || rule.scales.length > 0;
}

// What a delivery cost agreed in one currency comes to on each line of an order in another, at the ratio between
// them; nothing while there is no ratio. An amount per quantity is worked out in its own currency and each line's
// share converted, so a small rate is not rounded before it is multiplied
export function deliveryCostSharesIn(
  rule: DeliveryCostRule,
  lines: DeliveryCostLine[],
  from: string,
  to: string,
  ratio: ExchangeRatio | null,
): DeliveryCostShare[] {
  if (!deliveryCostNeedsRate(rule, from, to)) return deliveryCostShares(rule, lines);
  if (ratio === null) return [];
  if (!isPerUnitDeliveryCost(rule.calculation)) {
    return deliveryCostShares(deliveryCostRuleIn(rule, from, to, ratio), lines);
  }
  return deliveryCostShares(rule, lines).map((share) => ({
    ...share,
    value: convertMinorAt(share.value, from, to, ratio),
  }));
}

// What a delivery cost comes to on each of the lines it is charged on. One amount for the whole order is shared over
// them by their value, their quantity or equally; every other cost is worked out line by line
export function deliveryCostShares(rule: DeliveryCostRule, lines: DeliveryCostLine[]): DeliveryCostShare[] {
  if (lines.length === 0) return [];
  if (rule.wholeOrder) {
    const goodsValue = lines.reduce((total, line) => total + line.value, 0n);
    const amount = wholeMinor(deliveryCostRateAt(rule, goodsValue.toString()));
    const slices = allocateByWeight(amount, wholeOrderWeights(rule.distribution, lines));
    return lines.map((line, index) => ({ lineId: line.id, basisQuantity: null, value: slices[index] }));
  }
  return lines.map((line) => lineShare(rule, line));
}

// What a goods receipt takes of a line's share of a delivery cost: the share in proportion to what the line has
// received of what it orders, less what earlier receipts took, so the receipts of a line received in full take
// exactly its share (SAP posts a fixed amount in proportion to the quantity received too)
export function deliveryCostReceived(
  shareValue: bigint,
  ordered: Decimal.Value,
  receivedBefore: Decimal.Value,
  received: Decimal.Value,
): bigint {
  if (new Decimal(ordered).lte(0)) return 0n;
  const takenAt = (quantity: Decimal.Value) =>
    wholeMinor(new Decimal(shareValue.toString()).times(quantity).dividedBy(ordered));
  return takenAt(new Decimal(receivedBefore).plus(received)) - takenAt(receivedBefore);
}

// What of a cost laid on stock falls on the part of it still on hand, of all that was ever put into that stock
export function onHandPart(amount: bigint, onHand: Decimal.Value, putIn: Decimal.Value): bigint {
  const share = Decimal.min(1, new Decimal(onHand).dividedBy(putIn));
  return wholeMinor(new Decimal(amount.toString()).times(share));
}

function lineShare(rule: DeliveryCostRule, line: DeliveryCostLine): DeliveryCostShare {
  switch (rule.calculation) {
    case DeliveryCostCalculationValues.PERCENT:
      return {
        lineId: line.id,
        basisQuantity: null,
        value: wholeMinor(
          new Decimal(line.value.toString()).times(deliveryCostRateAt(rule, line.value.toString())).dividedBy(100),
        ),
      };
    case DeliveryCostCalculationValues.FIXED:
      return {
        lineId: line.id,
        basisQuantity: null,
        value: wholeMinor(deliveryCostRateAt(rule, line.value.toString())),
      };
    default: {
      if (line.unitQuantity === null) return { lineId: line.id, basisQuantity: null, value: 0n };
      const quantity = new Decimal(line.unitQuantity);
      return {
        lineId: line.id,
        basisQuantity: quantity.toFixed(3, Decimal.ROUND_HALF_UP),
        value: wholeMinor(quantity.times(deliveryCostRateAt(rule, quantity))),
      };
    }
  }
}

function wholeOrderWeights(distribution: CostDistributionMethod | null, lines: DeliveryCostLine[]): number[] {
  const weights =
    distribution === CostDistributionMethodValues.BY_QUANTITY
      ? lines.map((line) => new Decimal(line.quantity).toNumber())
      : distribution === CostDistributionMethodValues.EQUAL
        ? lines.map(() => 1)
        : lines.map((line) => new Decimal(line.value.toString()).toNumber());
  // Nothing to weigh by (every line worth nothing): share equally rather than lose the amount
  return weights.some((weight) => weight > 0) ? weights : lines.map(() => 1);
}

function wholeMinor(amount: Decimal): bigint {
  return BigInt(amount.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0));
}

type EnteredAmount = Pick<CurrencyAmountDto, 'currency' | 'value'>;

interface FieldError {
  field: string;
  message: string;
}

export interface DeliveryCostRuleInput {
  calculation: DeliveryCostCalculation;
  wholeOrder?: boolean;
  distribution?: CostDistributionMethod;
  amount?: EnteredAmount;
  percent?: number;
  uomId?: string;
}

export interface StoredDeliveryCostRule {
  calculation: DeliveryCostCalculation;
  wholeOrder: boolean;
  distribution: CostDistributionMethod | null;
  amount: bigint | null;
  percent: number | null;
  uomId: string | null;
}

export interface DeliveryCostScaleInput {
  fromQuantity?: number;
  fromValue?: EnteredAmount;
  amount?: EnteredAmount;
  percent?: number;
}

export interface StoredDeliveryCostScale {
  fromQuantity: string | null;
  fromValue: bigint | null;
  amount: bigint | null;
  percent: string | null;
}

// How an entered delivery cost is stored, with what is wrong with it: a percentage has a percent; an amount per
// quantity an amount and a unit; a fixed amount an amount, charged on each line or once for the whole order and then
// shared by value unless said otherwise; a cost for one item is never for the whole order
export function storedDeliveryCostRule(
  entered: DeliveryCostRuleInput,
  currencyCode: string,
  forOneItem: boolean,
): { rule: StoredDeliveryCostRule; errors: FieldError[] } {
  const errors: FieldError[] = [];
  const isPercent = entered.calculation === DeliveryCostCalculationValues.PERCENT;
  const isPerQuantity = isPerUnitDeliveryCost(entered.calculation);
  const wholeOrder = entered.wholeOrder === true;
  if (wholeOrder && entered.calculation !== DeliveryCostCalculationValues.FIXED) {
    errors.push({ field: 'wholeOrder', message: 'Only a fixed amount can be for the whole order' });
  }
  if (wholeOrder && forOneItem) {
    errors.push({ field: 'wholeOrder', message: 'A cost for one item is charged on its line' });
  }
  if (isPercent && entered.percent === undefined) errors.push({ field: 'percent', message: 'Percentage is required' });
  if (!isPercent && entered.amount === undefined) errors.push({ field: 'amount', message: 'Amount is required' });
  if (isPerQuantity && entered.uomId === undefined) errors.push({ field: 'uomId', message: 'Unit is required' });
  const amount =
    isPercent || entered.amount === undefined ? null : enteredMinor(entered.amount, currencyCode, 'amount', errors);
  return {
    rule: {
      calculation: entered.calculation,
      wholeOrder,
      distribution: wholeOrder ? (entered.distribution ?? CostDistributionMethodValues.BY_VALUE) : null,
      amount,
      percent: isPercent && entered.percent !== undefined ? entered.percent : null,
      uomId: isPerQuantity && entered.uomId !== undefined ? entered.uomId : null,
    },
    errors,
  };
}

// The breaks entered for a delivery cost as it stores them, lowest first, with what is wrong with them: a cost charged
// per quantity breaks at quantities of its unit, any other at goods values; each break gives an amount, or a
// percentage for a percentage cost, and no two start at the same point
export function storedDeliveryCostScales(
  entered: DeliveryCostScaleInput[],
  calculation: DeliveryCostCalculation,
  currencyCode: string,
): { scales: StoredDeliveryCostScale[]; errors: FieldError[] } {
  const errors: FieldError[] = [];
  if (entered.length > MAX_DELIVERY_COST_SCALES) {
    errors.push({ field: 'scales', message: `At most ${MAX_DELIVERY_COST_SCALES} breaks` });
  }
  const isPercent = calculation === DeliveryCostCalculationValues.PERCENT;
  const isPerQuantity = isPerUnitDeliveryCost(calculation);
  const seen = new Set<string>();
  const scales = entered.flatMap((scale, index): StoredDeliveryCostScale[] => {
    const field = `scales.${index}`;
    const before = errors.length;
    let fromQuantity: string | null = null;
    let fromValue: bigint | null = null;
    if (isPerQuantity) {
      if (scale.fromQuantity === undefined)
        errors.push({ field: `${field}.fromQuantity`, message: 'Quantity is required' });
      else fromQuantity = new Decimal(scale.fromQuantity).toFixed(3);
    } else if (scale.fromValue === undefined) {
      errors.push({ field: `${field}.fromValue`, message: 'Goods value is required' });
    } else {
      fromValue = enteredMinor(scale.fromValue, currencyCode, `${field}.fromValue`, errors);
    }
    let amount: bigint | null = null;
    let percent: string | null = null;
    if (isPercent) {
      if (scale.percent === undefined) errors.push({ field: `${field}.percent`, message: 'Percentage is required' });
      else percent = new Decimal(scale.percent).toFixed(4);
    } else if (scale.amount === undefined) {
      errors.push({ field: `${field}.amount`, message: 'Amount is required' });
    } else {
      amount = enteredMinor(scale.amount, currencyCode, `${field}.amount`, errors);
    }
    if (errors.length > before) return [];
    const start = `${fromQuantity}|${fromValue}`;
    if (seen.has(start)) {
      errors.push({
        field: isPerQuantity ? `${field}.fromQuantity` : `${field}.fromValue`,
        message: 'Another break starts here',
      });
      return [];
    }
    seen.add(start);
    return [{ fromQuantity, fromValue, amount, percent }];
  });
  const startOf = (scale: StoredDeliveryCostScale) =>
    new Decimal(scale.fromQuantity === null ? String(scale.fromValue) : scale.fromQuantity);
  return { scales: scales.sort((a, b) => startOf(a).comparedTo(startOf(b))), errors };
}

function enteredMinor(amount: EnteredAmount, currencyCode: string, field: string, errors: FieldError[]): bigint | null {
  if (amount.currency !== currencyCode) {
    errors.push({ field, message: `Must be in ${currencyCode}` });
    return null;
  }
  const minor = majorToMinor(amount.value, amount.currency as CurrencyCode, field);
  if (minor <= 0n) {
    errors.push({ field, message: 'Must be above zero' });
    return null;
  }
  return minor;
}
