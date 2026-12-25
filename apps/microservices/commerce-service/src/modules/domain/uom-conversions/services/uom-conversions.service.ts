import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { DisplayUnitRatios } from '@/db/schema';
import type { BaseUnitSizeDto } from '../dto/entity/base-unit-size.dto';
import { type DisplayQuantityPartDto, DisplayUomQuantityDto } from '../dto/entity/display-uom-quantity.dto';
import type { UnitRatioDto } from '../dto/entity/unit-ratio.dto';
import { UomFactorLookup } from '../dto/entity/uom-factor-lookup.dto';
import {
  type ConversionPair,
  UomConversionsDomainRepository,
  type UomRow,
} from '../repositories/uom-conversions.repository';

const QTY_DP = 3;

type UnitRatio = Pick<UomRow, 'baseUomQty' | 'uomQty'>;

type ItemConversion = { uomId: string } & ConversionPair;

type StockRatio = ConversionPair & { isPack: boolean };

@Injectable()
export class UomConversionsDomainService {
  constructor(private readonly repository: UomConversionsDomainRepository) {}

  async toPrimaryUomQuantity(inventoryItemId: string, uomId: string, qty: number): Promise<number> {
    const factor = await this.resolveFactor(inventoryItemId, uomId);
    return roundQty(new Decimal(qty).times(factor));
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
          return [{ uomId, name: unit.name, symbol: unit.symbol, ...ratio }];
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

  // Returns each unit's symbol, unit group and size in the base unit of its group, keyed by unit
  async findBaseUnitSizes(uomIds: string[]): Promise<Map<string, BaseUnitSizeDto>> {
    const units = await this.repository.findUoms([...new Set(uomIds)]);
    return new Map(
      [...units].map(([id, unit]) => [
        id,
        {
          symbol: unit.symbol,
          dimensionId: unit.dimensionId,
          allowDecimal: unit.allowDecimal,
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
  if (!unit || !stockUnit) return null;

  if (unitGroup(unit, uomId) === unitGroup(stockUnit, stockUomId)) {
    const ratio = ratioWithinGroup(unit, stockUnit);
    return comesExactly(ratio, stockUnit.allowDecimal) ? { ...ratio, isPack: false } : null;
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
    if (comesExactly(ratio, stockUnit.allowDecimal)) return ratio;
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

// Returns whether one unit comes to the stock unit to 3 decimals, or whole where the stock unit takes no decimals
function comesExactly(ratio: ConversionPair, stockAllowsDecimal: boolean): boolean {
  const size = pairToFactor(ratio);
  return stockAllowsDecimal ? size.toDecimalPlaces(QTY_DP).eq(size) : size.isInteger();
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
// Reduces to target.baseUomQty/uomQty when inventory item primary is the dimension's base (baseUomQty=uomQty=1).
function globalPairToInventoryItemFactor(targetUom: UnitRatio, inventoryItemPrimaryUom: UnitRatio): Decimal {
  return new Decimal(targetUom.baseUomQty)
    .times(inventoryItemPrimaryUom.uomQty)
    .dividedBy(new Decimal(targetUom.uomQty).times(inventoryItemPrimaryUom.baseUomQty));
}

// Returns a unit's name with its symbol
function formatUom(uomRow: UomRow): string {
  return uomRow.symbol ? `${uomRow.name} (${uomRow.symbol})` : uomRow.name;
}
