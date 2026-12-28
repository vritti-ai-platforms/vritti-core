import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { type CurrencyAmountDto, type CurrencyCode, majorToMinor, minorToMajor } from '@vritti/api-sdk/money';
import {
  amountAtContent,
  type BatchSize,
  batchSizeDifference,
  type ContentPrice,
  type ContentPriceColumns,
  type DisplayUnitRatios,
  decimalsMessage,
  fitsDecimals,
  type HeldPieces,
  isBatchSizeAllowed,
  overDecimals,
  quantityOfPieces,
  stockUnitsPerPiece,
} from '@/db/schema';
import type { BaseUnitSizeDto } from '../dto/entity/base-unit-size.dto';
import { type DisplayQuantityPartDto, DisplayUomQuantityDto } from '../dto/entity/display-uom-quantity.dto';
import type { MeasuredBatchDto } from '../dto/entity/measured-batch.dto';
import type { UnitByBatchDto } from '../dto/entity/unit-by-batch.dto';
import type { UnitRatioDto } from '../dto/entity/unit-ratio.dto';
import { UomFactorLookup } from '../dto/entity/uom-factor-lookup.dto';
import {
  type ContentUnit,
  type ConversionPair,
  UomConversionsDomainRepository,
  type UomRow,
} from '../repositories/uom-conversions.repository';

const QTY_DP = 3;

type UnitRatio = Pick<UomRow, 'baseUomQty' | 'uomQty'>;

type ItemConversion = { uomId: string } & ConversionPair;

type StockRatio = ConversionPair & { isPack: boolean };

// A quantity of a batch counted in pieces: in the unit it is recorded in, in the stock unit, and its pieces
export type CountedPieces = { quantity: number; primaryUomQty: number; pieces: number };

// An entered price with its quantity breaks, for the goods in their unit or, priced by content, for what they hold
export interface EnteredPrice {
  pricedByContent?: boolean;
  unitPrice?: CurrencyAmountDto | null;
  scales?: { fromQty: number; unitPrice: CurrencyAmountDto }[];
}

// An entered price with what was entered for the content, null for a price of the goods themselves
export type PricedAtUsualContent<TPrice> = TPrice & { contentPrice: ContentPrice | null };

type BatchSizeEntry = { uomQty: number; primaryUomQty: number };

@Injectable()
export class UomConversionsDomainService {
  constructor(private readonly repository: UomConversionsDomainRepository) {}

  // Turns an entered quantity into the item's stock unit, refusing one with more decimals than its unit takes or that
  // the stock unit cannot hold exactly; `field` is the form field the refusal is shown on
  async toPrimaryUomQuantity(inventoryItemId: string, uomId: string, qty: number, field = 'quantity'): Promise<number> {
    const [factor, stockUomId] = await Promise.all([
      this.resolveFactor(inventoryItemId, uomId),
      this.repository.findInventoryItemPrimaryUomId(inventoryItemId),
    ]);
    if (!stockUomId) throw new NotFoundException(`Inventory item ${inventoryItemId} not found.`);
    const units = await this.repository.findUoms([uomId, stockUomId]);
    const primaryQty = new Decimal(qty).times(factor);
    this.assertFit(units.get(uomId), qty, field);
    this.assertFit(units.get(stockUomId), primaryQty, field);
    return primaryQty.toNumber();
  }

  // Expresses a primary-unit quantity in the item's display unit, exactly and as whole display units plus the primary
  // units left over; a negative quantity splits toward zero
  toDisplayUomQuantity(primaryUomQty: number, ratios: DisplayUnitRatios): DisplayUomQuantityDto {
    const conversion = ratios.conversion ?? displayRatioThroughConversion(ratios);
    const factor = conversion
      ? pairToFactor(conversion)
      : globalPairToInventoryItemFactor(ratios.displayUom, ratios.primaryUom);
    const exact = new Decimal(primaryUomQty).dividedBy(factor);
    const whole = exact.trunc();
    return {
      primaryUomQty,
      displayUomQty: roundQty(exact),
      wholeDisplayUomQty: whole.toNumber(),
      remainderPrimaryUomQty: roundQty(new Decimal(primaryUomQty).minus(whole.times(factor))),
      displayUomSymbol: ratios.displayUom.symbol,
      primaryUomSymbol: ratios.primaryUom.symbol,
      isPack: conversion !== null,
      breakdown: conversion ? packBreakdown(primaryUomQty, factor, ratios) : [],
    };
  }

  // Expresses each named primary-unit quantity of one item in its display unit, keyed as given; a missing quantity
  // stays null
  toDisplayUomQuantities<K extends string>(
    quantities: Record<K, number | null>,
    ratios: DisplayUnitRatios,
  ): Record<K, DisplayUomQuantityDto | null> {
    return _.mapValues(quantities, (qty) => (qty === null ? null : this.toDisplayUomQuantity(qty, ratios))) as Record<
      K,
      DisplayUomQuantityDto | null
    >;
  }

  // Returns each of the item's units with its ratio to the primary unit, leaving out those the item can't use
  async findUnitRatios(inventoryItemId: string, primaryUomId: string, uomIds: string[]): Promise<UnitRatioDto[]> {
    const ratios = await this.findUnitRatiosForItems([{ inventoryItemId, primaryUomId, uomIds }]);
    return ratios.get(inventoryItemId) ?? [];
  }

  // Returns each item's units with their ratios to its primary unit, keyed by item, in two queries
  async findUnitRatiosForItems(
    items: { inventoryItemId: string; primaryUomId: string; uomIds: string[] }[],
  ): Promise<Map<string, UnitRatioDto[]>> {
    if (items.length === 0) return new Map();
    const conversions = await this.repository.findInventoryItemConversions(items.map((item) => item.inventoryItemId));
    const uomRows = await this.repository.findUoms([
      ...new Set([
        ...items.flatMap((item) => [...item.uomIds, item.primaryUomId]),
        ...conversions.map((conversion) => conversion.uomId),
      ]),
    ]);
    const conversionsByItem = _.groupBy(conversions, (conversion) => conversion.inventoryItemId);
    return new Map(
      items.map(({ inventoryItemId, primaryUomId, uomIds }) => {
        if (!uomRows.has(primaryUomId)) {
          throw new NotFoundException(`Inventory item primary UOM ${primaryUomId} not found.`);
        }
        const itemConversions = conversionsByItem[inventoryItemId] ?? [];
        const units = uomIds.flatMap((uomId) => {
          const unit = uomRows.get(uomId);
          const ratio = stockRatio(uomId, primaryUomId, itemConversions, uomRows);
          if (!unit || !ratio) return [];
          return [{ uomId, name: unit.name, symbol: unit.symbol, decimals: unit.decimals, ...ratio }];
        });
        return [inventoryItemId, units];
      }),
    );
  }

  // Returns each of an item's given units with its exact ratio to the item's primary unit
  async findItemUnitRatios(inventoryItemId: string, uomIds: string[]): Promise<UnitRatioDto[]> {
    const primaryUomId = await this.repository.findInventoryItemPrimaryUomId(inventoryItemId);
    if (!primaryUomId) throw new NotFoundException(`Inventory item ${inventoryItemId} not found.`);
    return this.findUnitRatios(inventoryItemId, primaryUomId, uomIds);
  }

  // Returns the unit of an item whose size is measured batch by batch, none when every size is fixed
  findUnitByBatch(inventoryItemId: string): Promise<UnitByBatchDto | null> {
    return this.repository.findUnitByBatch(inventoryItemId);
  }

  // Returns the unit each of the items given is counted in by the piece, by item; items counted in no pieces are left out
  findPieceUnits(inventoryItemIds: string[]): Promise<Map<string, { uomId: string; symbol: string }>> {
    return this.repository.findPieceUnits(inventoryItemIds);
  }

  // Returns what a batch was measured at as it is kept, none for an item whose sizes are all fixed; refuses a missing
  // measurement, one its units can't hold and one further from the usual size than the item allows
  async measureBatch(inventoryItemId: string, entered: BatchSizeEntry | null): Promise<MeasuredBatchDto | null> {
    const unit = await this.repository.findUnitByBatch(inventoryItemId);
    if (!unit) {
      if (!entered) return null;
      throw new ValidationException({
        label: 'Not Measured by Batch',
        detail: "None of this item's units varies by batch, so its batches take no size.",
        errors: [{ field: 'size.uomQty', message: 'Not measured by batch' }],
      });
    }
    const stockUomId = await this.repository.findInventoryItemPrimaryUomId(inventoryItemId);
    if (!stockUomId) throw new NotFoundException(`Inventory item ${inventoryItemId} not found.`);
    const stockUnit = (await this.repository.findUoms([stockUomId])).get(stockUomId);
    if (!stockUnit) throw new NotFoundException(`UOM ${stockUomId} not found.`);
    if (!entered) {
      throw new ValidationException({
        label: 'Batch Not Measured',
        detail: `Measure the batch: its size in ${unit.symbol} and what that comes to in ${stockUnit.symbol}.`,
        errors: [{ field: 'size.primaryUomQty', message: `Enter the ${stockUnit.symbol}` }],
      });
    }
    const errors = [
      ...overDecimals([{ field: 'size.uomQty', quantity: entered.uomQty }], unit),
      ...overDecimals([{ field: 'size.primaryUomQty', quantity: entered.primaryUomQty }], stockUnit),
    ];
    if (errors.length > 0) throw new ValidationException({ label: 'Too Many Decimals', errors });
    if (!isBatchSizeAllowed(entered, unit, unit.tolerancePercent)) {
      const sizeOf = (size: BatchSize) =>
        `${stockUnitsPerPiece(size).toDecimalPlaces(3).toString()} ${stockUnit.symbol}`;
      throw new ValidationException({
        label: 'Too Far From the Usual Size',
        detail: `1 ${unit.symbol} of this batch comes to ${sizeOf(entered)}; it is usually ${sizeOf(unit)}. That is ${batchSizeDifference(entered, unit).toDecimalPlaces(2).toString()}% away and the item allows ${unit.tolerancePercent}%.`,
        errors: [{ field: 'size.primaryUomQty', message: `More than ${unit.tolerancePercent}% from the usual size` }],
      });
    }
    return { uomId: unit.uomId, uomQty: entered.uomQty, primaryUomQty: entered.primaryUomQty };
  }

  // Works out a quantity of a batch counted in pieces: entered in the piece unit it is the pieces, and in any other unit
  // the pieces are given and the batch's size makes the quantity. Taking every piece held takes all that is left
  async countPieces(
    inventoryItemId: string,
    entry: { uomId: string; quantity?: number; pieces?: number; field: string },
    size: MeasuredBatchDto,
    held?: HeldPieces,
  ): Promise<CountedPieces> {
    const inPieces = entry.uomId === size.uomId;
    const pieces = inPieces ? entry.quantity : entry.pieces;
    const field = inPieces ? entry.field : 'pieces';
    if (pieces === undefined || !Number.isInteger(pieces) || pieces <= 0) {
      throw new ValidationException({
        label: 'Pieces Required',
        detail: 'This item is counted in pieces of its own weight. Enter how many whole pieces there are.',
        errors: [{ field, message: 'Enter a whole number of pieces' }],
      });
    }
    if (held && new Decimal(pieces).gt(held.pieces)) {
      throw new ValidationException({
        label: 'More Than the Batch Has',
        detail: `Only ${held.pieces} of the batch are left.`,
        errors: [{ field, message: `At most ${held.pieces}` }],
      });
    }
    const [factor, stockUomId] = await Promise.all([
      inPieces ? null : this.resolveFactor(inventoryItemId, entry.uomId),
      this.repository.findInventoryItemPrimaryUomId(inventoryItemId),
    ]);
    if (!stockUomId) throw new NotFoundException(`Inventory item ${inventoryItemId} not found.`);
    const units = await this.repository.findUoms([entry.uomId, stockUomId]);
    const stockUnit = units.get(stockUomId);
    if (!stockUnit) throw new NotFoundException(`UOM ${stockUomId} not found.`);
    const primaryQty = quantityOfPieces(pieces, size, stockUnit.decimals, held);
    const quantity = factor ? primaryQty.dividedBy(factor) : new Decimal(pieces);
    this.assertFit(units.get(entry.uomId), quantity, entry.field);
    return { quantity: quantity.toNumber(), primaryUomQty: primaryQty.toNumber(), pieces };
  }

  // Turns a price entered for an item's content into the price of its unit at the usual content, keeping what was entered
  // beside it, breaks included; a price of the goods themselves stays as entered
  async priceAtUsualContent<TPrice extends EnteredPrice>(
    inventoryItemId: string,
    uomId: string,
    entered: TPrice,
  ): Promise<PricedAtUsualContent<TPrice>> {
    const { unitPrice } = entered;
    if (!entered.pricedByContent) return { ...entered, contentPrice: null };
    if (!unitPrice) {
      throw new ValidationException({
        label: 'Price Required',
        detail: 'Enter the price of the content.',
        errors: [{ field: 'unitPrice', message: 'Enter the price' }],
      });
    }
    const [content, factor] = await Promise.all([
      this.findContentUnits([inventoryItemId]).then((units) => units.get(inventoryItemId)),
      this.resolveFactor(inventoryItemId, uomId),
    ]);
    if (!content) {
      throw new ValidationException({
        label: 'Not Priced by Content',
        detail: 'This item has no unit measuring its content. Add one under Units, or price the item itself.',
        errors: [{ field: 'pricedByContent', message: 'The item has no unit for its content' }],
      });
    }
    const atUsual = (price: CurrencyAmountDto, field: string) => {
      const currency = price.currency as CurrencyCode;
      const contentUnitPrice = majorToMinor(price.value, currency, field);
      const goodsPrice = amountAtContent(contentUnitPrice, factor, content);
      if (goodsPrice <= 0n) {
        throw new ValidationException({
          label: 'Price Too Low',
          detail: 'At the usual content one unit of the item would cost nothing.',
          errors: [{ field, message: 'Comes to nothing for one unit' }],
        });
      }
      return {
        contentUnitPrice,
        unitPrice: { currency: price.currency, value: minorToMajor(goodsPrice, currency) },
      };
    };
    const main = atUsual(unitPrice, 'unitPrice');
    return {
      ...entered,
      unitPrice: main.unitPrice,
      scales: entered.scales?.map((scale, index) => ({
        fromQty: scale.fromQty,
        ...atUsual(scale.unitPrice, `scales.${index}.unitPrice`),
      })),
      contentPrice: { ...content, unitPrice: main.contentUnitPrice },
    };
  }

  // Returns the unit each of the items given is priced in by its content, by item; items with none are left out
  findContentUnits(inventoryItemIds: string[]): Promise<Map<string, ContentUnit>> {
    return this.repository.findContentUnits([...new Set(inventoryItemIds)]);
  }

  // Returns the content price each line is ordered at, in order: its price with its item's usual content, null for a line
  // priced by the goods themselves
  async findContentPrices(
    lines: (ContentPriceColumns & { inventoryItemId: string })[],
  ): Promise<(ContentPrice | null)[]> {
    const units = await this.findContentUnits(
      lines.filter((line) => line.contentUnitPrice !== null).map((line) => line.inventoryItemId),
    );
    return lines.map((line) => {
      if (line.contentUnitPrice === null) return null;
      const unit = units.get(line.inventoryItemId);
      if (!unit || unit.uomId !== line.contentUomId) {
        throw new BadRequestException({
          label: 'Not Priced by Content',
          detail: 'A line is priced by content its item no longer measures. Enter its price again.',
        });
      }
      return { ...unit, unitPrice: line.contentUnitPrice };
    });
  }

  // Refuses entered quantities with more decimals than their units take, naming every one on its own field
  async assertQuantitiesFit(
    entries: { uomId: string; quantity: number | null | undefined; field: string }[],
  ): Promise<void> {
    const entered = entries.filter((entry) => entry.quantity !== null && entry.quantity !== undefined);
    const fractional = entered.filter((entry) => !Number.isInteger(entry.quantity));
    if (fractional.length === 0) return;
    const units = await this.repository.findUoms([...new Set(fractional.map((entry) => entry.uomId))]);
    const errors = fractional.flatMap(({ uomId, quantity, field }) => {
      const unit = units.get(uomId);
      return unit ? overDecimals([{ field, quantity }], unit) : [];
    });
    if (errors.length > 0) throw new ValidationException({ label: 'Too Many Decimals', errors });
  }

  // Returns each unit's symbol, unit group and size in the base unit of its group, keyed by unit
  async findBaseUnitSizes(uomIds: string[]): Promise<Map<string, BaseUnitSizeDto>> {
    const units = await this.repository.findUoms([...new Set(uomIds)]);
    return new Map(
      [...units].map(([id, unit]) => [
        id,
        {
          symbol: unit.symbol,
          measureId: unit.measureId,
          decimals: unit.decimals,
          baseOffset: unit.baseOffset,
          baseUnits: new Decimal(unit.baseUomQty).dividedBy(unit.uomQty),
        },
      ]),
    );
  }

  // Resolves primary units per unit for many (item, unit) pairs in three reads, leaving out those it can't convert
  async resolveFactors(pairs: { inventoryItemId: string; uomId: string }[]): Promise<UomFactorLookup> {
    const inventoryItemIds = [...new Set(pairs.map((pair) => pair.inventoryItemId))];
    const [primaryUomIds, conversionRows] = await Promise.all([
      this.repository.findInventoryItemPrimaryUomIds(inventoryItemIds),
      this.repository.findInventoryItemConversions(inventoryItemIds),
    ]);
    const uomRows = await this.repository.findUoms([
      ...new Set([
        ...pairs.map((pair) => pair.uomId),
        ...primaryUomIds.values(),
        ...conversionRows.map((row) => row.uomId),
      ]),
    ]);
    const conversionsByItem = _.groupBy(conversionRows, (row) => row.inventoryItemId);

    const factors = new Map<string, Decimal>();
    for (const { inventoryItemId, uomId } of pairs) {
      const primaryUomId = primaryUomIds.get(inventoryItemId);
      if (!primaryUomId) continue;
      const ratio = stockRatio(uomId, primaryUomId, conversionsByItem[inventoryItemId] ?? [], uomRows);
      if (ratio) factors.set(UomFactorLookup.key(inventoryItemId, uomId), pairToFactor(ratio));
    }
    return new UomFactorLookup(factors);
  }

  private assertFit(unit: UomRow | undefined, quantity: Decimal.Value, field: string): void {
    if (!unit || fitsDecimals(quantity, unit.decimals)) return;
    const message = decimalsMessage(unit.symbol, unit.decimals);
    throw new ValidationException({ label: 'Too Many Decimals', detail: `${message}.`, errors: [{ field, message }] });
  }

  // Resolves primary units per unit for one (item, unit) pair, or refuses a unit the item can't convert
  private async resolveFactor(inventoryItemId: string, uomId: string): Promise<Decimal> {
    const factor = (await this.resolveFactors([{ inventoryItemId, uomId }])).get(inventoryItemId, uomId);
    if (factor) return factor;
    const inventoryItem = await this.repository.findInventoryItem(inventoryItemId);
    if (!inventoryItem) throw new NotFoundException(`Inventory item ${inventoryItemId} not found.`);
    const units = await this.repository.findUoms([uomId, inventoryItem.primaryUomId]);
    const targetUom = units.get(uomId);
    const primaryUom = units.get(inventoryItem.primaryUomId);
    if (!targetUom) throw new NotFoundException(`UOM ${uomId} not found.`);
    if (!primaryUom) throw new NotFoundException(`Inventory item primary UOM ${inventoryItem.primaryUomId} not found.`);
    throw new BadRequestException(
      `No UOM conversion from ${formatUom(targetUom)} to ${formatUom(primaryUom)} for "${inventoryItem.name}". Add one to continue.`,
    );
  }
}

// Returns a unit's ratio to the item's stock unit, or null when the item can't use the unit
function stockRatio(
  uomId: string,
  stockUomId: string,
  conversions: ItemConversion[],
  uomRows: Map<string, UomRow>,
): StockRatio | null {
  if (uomId === stockUomId) return { primaryUomQty: 1, uomQty: 1, isPack: false };

  const ownConversion = conversions.find((conversion) => conversion.uomId === uomId);
  if (ownConversion) {
    return { primaryUomQty: ownConversion.primaryUomQty, uomQty: ownConversion.uomQty, isPack: true };
  }

  const unit = uomRows.get(uomId);
  const stockUnit = uomRows.get(stockUomId);
  if (!unit || !stockUnit || unit.baseOffset !== null) return null;

  if (unitGroup(unit, uomId) === unitGroup(stockUnit, stockUomId)) {
    const ratio = ratioWithinGroup(unit, stockUnit);
    return comesExactly(ratio, stockUnit.decimals) ? { ...ratio, isPack: false } : null;
  }

  const ratio = ratioThroughGroupConversion(uomId, unit, stockUnit, conversions, uomRows);
  return ratio ? { ...ratio, isPack: true } : null;
}

// Returns the unit's ratio to the stock unit through the item's conversion on another unit of its group, if exact
function ratioThroughGroupConversion(
  uomId: string,
  unit: UomRow,
  stockUnit: UomRow,
  conversions: ItemConversion[],
  uomRows: Map<string, UomRow>,
): ConversionPair | null {
  const groupConversions = conversions.filter((conversion) => {
    const convertedUnit = uomRows.get(conversion.uomId);
    return convertedUnit !== undefined && unitGroup(convertedUnit, conversion.uomId) === unitGroup(unit, uomId);
  });
  const baseUnitFirst = _.sortBy(groupConversions, (conversion) => uomRows.get(conversion.uomId)?.baseUnitId !== null);
  for (const conversion of baseUnitFirst) {
    const convertedUnit = uomRows.get(conversion.uomId);
    if (!convertedUnit) continue;
    const ratio = throughConversion(ratioWithinGroup(unit, convertedUnit), conversion);
    if (comesExactly(ratio, stockUnit.decimals)) return ratio;
  }
  return null;
}

// Returns the display unit's ratio to the stock unit through the item's conversion on a unit of its group, or null
function displayRatioThroughConversion(ratios: DisplayUnitRatios): ConversionPair | null {
  const through = ratios.throughConversion;
  if (!through) return null;
  const convertedUnit = { baseUomQty: through.viaBaseUomQty, uomQty: through.viaUomQty };
  return throughConversion(ratioWithinGroup(ratios.displayUom, convertedUnit), through);
}

// Returns how many of `to` one `from` comes to, two units of one group, as a ratio in lowest terms
function ratioWithinGroup(from: UnitRatio, to: UnitRatio): ConversionPair {
  const toUnits = new Decimal(from.baseUomQty).times(to.uomQty);
  const fromUnits = new Decimal(from.uomQty).times(to.baseUomQty);
  return lowestTerms(toUnits, fromUnits);
}

// Returns a unit's ratio to the stock unit from its ratio to a converted unit and that unit's conversion
function throughConversion(unitInConvertedUnits: ConversionPair, conversion: ConversionPair): ConversionPair {
  const stockUnits = new Decimal(unitInConvertedUnits.primaryUomQty).times(conversion.primaryUomQty);
  const units = new Decimal(unitInConvertedUnits.uomQty).times(conversion.uomQty);
  return lowestTerms(stockUnits, units);
}

// Returns a ratio of two whole numbers in lowest terms
function lowestTerms(primaryUomQty: Decimal, uomQty: Decimal): ConversionPair {
  const divisor = greatestCommonDivisor(primaryUomQty, uomQty);
  return {
    primaryUomQty: primaryUomQty.dividedBy(divisor).toNumber(),
    uomQty: uomQty.dividedBy(divisor).toNumber(),
  };
}

// Returns the greatest common divisor of two whole numbers
function greatestCommonDivisor(a: Decimal, b: Decimal): Decimal {
  return b.isZero() ? a : greatestCommonDivisor(b, a.mod(b));
}

// Returns whether one unit comes to the stock unit exactly at the decimals that unit takes
function comesExactly(ratio: ConversionPair, stockDecimals: number): boolean {
  return new Decimal(ratio.primaryUomQty).times(Decimal.pow(10, stockDecimals)).mod(ratio.uomQty).isZero();
}

// Returns a unit's group: the base unit it derives from, or itself when it is a base unit
function unitGroup(unit: UomRow, uomId: string): string {
  return unit.baseUnitId ?? uomId;
}

// Splits a quantity toward zero into whole display packs, then — when the item cascades its units — whole units of each
// smaller pack that fits evenly into the one above it, largest first, then the primary units left over; zero shares are
// left out, and nothing at all reads as zero primary units
function packBreakdown(
  primaryUomQty: number,
  displayFactor: Decimal,
  ratios: DisplayUnitRatios,
): DisplayQuantityPartDto[] {
  const rungs = [{ symbol: ratios.displayUom.symbol, size: displayFactor }];
  if (ratios.cascadeUnits) {
    const smaller = ratios.packs
      .map((pack) => ({ symbol: pack.symbol, size: pairToFactor(pack) }))
      .filter((pack) => pack.size.lt(displayFactor) && pack.size.gt(1))
      .sort((a, b) => b.size.comparedTo(a.size));
    for (const pack of smaller) {
      if (rungs[rungs.length - 1].size.mod(pack.size).isZero()) rungs.push(pack);
    }
  }
  const parts: DisplayQuantityPartDto[] = [];
  let left = new Decimal(primaryUomQty);
  for (const rung of rungs) {
    const qty = left.dividedBy(rung.size).trunc();
    if (!qty.isZero()) parts.push({ qty: qty.toNumber(), symbol: rung.symbol });
    left = left.minus(qty.times(rung.size));
  }
  if (!left.isZero() || parts.length === 0) parts.push({ qty: roundQty(left), symbol: ratios.primaryUom.symbol });
  return parts;
}

function roundQty(value: Decimal): number {
  return value.toDecimalPlaces(QTY_DP, Decimal.ROUND_HALF_UP).toNumber();
}

function pairToFactor(pair: ConversionPair): Decimal {
  return new Decimal(pair.primaryUomQty).dividedBy(pair.uomQty);
}

// factor = (target.baseUomQty × inventoryItemPrimary.uomQty) / (target.uomQty × inventoryItemPrimary.baseUomQty)
// Reduces to target.baseUomQty/uomQty when inventory item primary is the measure's main unit (baseUomQty=uomQty=1).
function globalPairToInventoryItemFactor(targetUom: UnitRatio, inventoryItemPrimaryUom: UnitRatio): Decimal {
  return new Decimal(targetUom.baseUomQty)
    .times(inventoryItemPrimaryUom.uomQty)
    .dividedBy(new Decimal(targetUom.uomQty).times(inventoryItemPrimaryUom.baseUomQty));
}

// Returns a unit's name with its symbol
function formatUom(uomRow: UomRow): string {
  return uomRow.symbol ? `${uomRow.name} (${uomRow.symbol})` : uomRow.name;
}
