import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  figureUnitIds,
  fitsDecimals,
  type InventoryItemUomConversion,
  InventoryTrackingValues,
  type ItemFigureEntries,
  type ItemFigures,
  inventoryItemUomConversions,
  itemFigureEntries,
  storedItemFigures,
  type UomSizeKind,
  UomSizeKindValues,
  uom,
} from '@/db/schema';

interface ConversionPair {
  primaryUomQty: number;
  uomQty: number;
}

type BatchSizing = { sizeKind?: UomSizeKind; tolerancePercent?: number | null };

type PackFigures = Partial<Omit<ItemFigures, 'netWeight' | 'netWeightUomId'>>;

import { InventoryItemUomConversionDto } from '../dto/entity/inventory-item-uom-conversion.dto';
import {
  InventoryItemUomConversionsDomainRepository,
  type PrimaryUnit,
} from '../repositories/inventory-item-uom-conversions.repository';

@Injectable()
export class InventoryItemUomConversionsDomainService {
  private readonly logger = new Logger(InventoryItemUomConversionsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    uomName: { column: uom.name, type: 'string' },
    uomSymbol: { column: uom.symbol, type: 'string' },
    primaryUomQty: { column: inventoryItemUomConversions.primaryUomQty, type: 'number' },
    uomQty: { column: inventoryItemUomConversions.uomQty, type: 'number' },
  };

  constructor(private readonly repository: InventoryItemUomConversionsDomainRepository) {}

  // Creates a per-item UOM conversion with its optional per-pack weight, volume and dimensions
  async create(
    inventoryItemId: string,
    dto: { uomId: string } & ConversionPair & BatchSizing & PackFigures,
    uomContext: { baseUnitId: string | null; name: string; symbol: string; decimals: number },
  ): Promise<CreateResponseDto<InventoryItemUomConversionDto>> {
    if (uomContext.baseUnitId !== null) {
      throw new ValidationException({
        detail: 'Per-item conversions are only allowed for base UOMs. Derived UOMs use the global conversion factor.',
        errors: [{ field: 'uomId', message: 'Derived units already have a global conversion factor.' }],
      });
    }

    const primaryUnit = await this.repository.findInventoryItemPrimaryUom(inventoryItemId);
    if (!primaryUnit) throw new NotFoundException('Inventory item not found.');
    if (primaryUnit.id === dto.uomId) {
      throw new ValidationException({
        detail:
          "An inventory item's primary UOM cannot have a per-inventory-item conversion (it would be 1:1 with itself).",
        errors: [{ field: 'uomId', message: "This is the inventory item's primary UOM — pick a different one." }],
      });
    }

    const sizing = resolveSizing(dto);
    validateConversionPair(dto, sizing.sizeKind);
    if (sizing.sizeKind === UomSizeKindValues.FIXED) validateExactSize(dto, uomContext.symbol, primaryUnit);

    const existing = await this.repository.findByInventoryItemAndUom(inventoryItemId, dto.uomId);
    if (existing) {
      throw new ValidationException({
        detail: 'A conversion for this unit already exists on this item.',
        errors: [{ field: 'uomId', message: 'A conversion for this unit already exists on this item.' }],
      });
    }

    if (sizing.sizeKind !== UomSizeKindValues.FIXED) {
      await this.assertMeasurableByBatch(inventoryItemId, sizing.sizeKind, uomContext, primaryUnit);
    }

    const figures = await this.storedFigures(dto);
    const uomConversion = await this.repository.create({
      inventoryItemId,
      uomId: dto.uomId,
      primaryUomQty: dto.primaryUomQty,
      uomQty: dto.uomQty,
      ...sizing,
      ...figures,
    });
    this.logger.log(
      `Created UOM conversion for inventory item ${inventoryItemId}: uomId=${dto.uomId}, primaryUomQty=${dto.primaryUomQty}, uomQty=${dto.uomQty}`,
    );
    return {
      success: true,
      message: 'UOM conversion created successfully.',
      data: InventoryItemUomConversionDto.from(
        { ...uomConversion, uomName: uomContext.name, uomSymbol: uomContext.symbol },
        (await this.figureEntriesOf([uomConversion]))[0],
      ),
    };
  }

  // Updates an existing UOM conversion's ratio and its per-pack weight, volume and dimensions
  async update(
    id: string,
    dto: ConversionPair & BatchSizing & PackFigures,
  ): Promise<SuccessResponseDto & { data: InventoryItemUomConversionDto }> {
    const existing = await this.repository.findByIdWithUom(id);
    if (!existing) throw new NotFoundException('UOM conversion not found.');

    const sizeKind = dto.sizeKind ?? existing.sizeKind;
    const sizing = resolveSizing({
      sizeKind,
      // An allowed difference left out stays, unless the size no longer varies by batch
      tolerancePercent:
        dto.tolerancePercent === undefined && sizeKind !== UomSizeKindValues.FIXED
          ? existing.tolerancePercent
          : dto.tolerancePercent,
    });
    validateConversionPair(dto, sizing.sizeKind);
    const primaryUnit = await this.repository.findInventoryItemPrimaryUom(existing.inventoryItemId);
    if (!primaryUnit) throw new NotFoundException('Inventory item not found.');
    if (sizing.sizeKind === UomSizeKindValues.FIXED) validateExactSize(dto, existing.uomSymbol, primaryUnit);
    const kindChanges = sizing.sizeKind !== existing.sizeKind;
    const sizeChanges = kindChanges || !pairToSize(dto).eq(pairToSize(existing));
    if (sizeChanges && (await this.repository.isGroupInUse(existing.inventoryItemId, existing.uomGroupId))) {
      throw new ConflictException({
        label: 'Conversion In Use',
        detail: `${existing.uomSymbol} is already used for this item, so its size can't change.`,
        errors: [{ field: 'uomQty', message: `${existing.uomSymbol} is in use` }],
      });
    }

    if (kindChanges && sizing.sizeKind !== UomSizeKindValues.FIXED) {
      await this.assertMeasurableByBatch(
        existing.inventoryItemId,
        sizing.sizeKind,
        { symbol: existing.uomSymbol, decimals: existing.uomDecimals },
        primaryUnit,
        id,
      );
    }

    const figures = await this.storedFigures(dto);
    const saved = await this.repository.update(id, {
      primaryUomQty: dto.primaryUomQty,
      uomQty: dto.uomQty,
      ...sizing,
      ...figures,
      updatedAt: new Date(),
    });
    this.logger.log(`Updated UOM conversion ${id}: primaryUomQty=${dto.primaryUomQty}, uomQty=${dto.uomQty}`);
    const [isUsed, displayGroup, [figureEntries]] = await Promise.all([
      this.repository.isGroupInUse(existing.inventoryItemId, existing.uomGroupId),
      this.repository.findInventoryItemDisplayUnitGroup(existing.inventoryItemId),
      this.figureEntriesOf([saved]),
    ]);
    return {
      success: true,
      message: 'UOM conversion updated successfully.',
      data: InventoryItemUomConversionDto.from(
        { ...saved, uomName: existing.uomName, uomSymbol: existing.uomSymbol },
        figureEntries,
        isUsed,
        displayGroup === existing.uomGroupId,
      ),
    };
  }

  // Returns paginated, filtered, sorted UOM conversions for an inventory item
  async findForTable(
    inventoryItemId: string,
    state: TableState,
  ): Promise<{ result: InventoryItemUomConversionDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, InventoryItemUomConversionsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, InventoryItemUomConversionsDomainService.FIELD_MAP);
    const where = and(filterWhere, searchWhere) || undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, InventoryItemUomConversionsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable(inventoryItemId, {
      where,
      orderBy: orderBy.length > 0 ? orderBy : [asc(inventoryItemUomConversions.createdAt)],
      limit,
      offset,
    });

    const [usedGroups, displayGroup, figures] = await Promise.all([
      this.repository.findUnitGroupsInUse(inventoryItemId).then((ids) => new Set(ids)),
      this.repository.findInventoryItemDisplayUnitGroup(inventoryItemId),
      this.figureEntriesOf(result),
    ]);

    return {
      result: result.map((row, index) =>
        InventoryItemUomConversionDto.from(
          row,
          figures[index],
          usedGroups.has(row.uomGroupId),
          row.uomGroupId === displayGroup,
        ),
      ),
      count,
    };
  }

  // Deletes a UOM conversion unless a supplier item is priced in its unit or it is the item's display unit
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findByIdWithUom(id);
    if (!existing) throw new NotFoundException('UOM conversion not found.');

    if (await this.repository.isGroupInUse(existing.inventoryItemId, existing.uomGroupId)) {
      throw new ConflictException(`${existing.uomSymbol} is already used for this item, so it can't be deleted.`);
    }

    if ((await this.repository.findInventoryItemDisplayUnitGroup(existing.inventoryItemId)) === existing.uomGroupId) {
      throw new ConflictException({
        label: 'Display Unit',
        detail: `The item is displayed in ${existing.uomSymbol} or a unit that converts through it. Change the display unit first.`,
        errors: [{ field: 'uomId', message: "Used by the item's display unit" }],
      });
    }

    await this.repository.delete(id);
    this.logger.log(`Deleted UOM conversion ${id}`);
    return { success: true, message: 'UOM conversion deleted successfully.' };
  }

  // Refuses a size measured by batch on an item not kept by batch, one with another such unit, pieces that are not whole
  // numbers, and pieces of an item whose stock on hand was never counted in them
  private async assertMeasurableByBatch(
    inventoryItemId: string,
    sizeKind: UomSizeKind,
    unit: { symbol: string; decimals: number },
    primaryUnit: PrimaryUnit,
    excludeId?: string,
  ): Promise<void> {
    if (primaryUnit.tracking !== InventoryTrackingValues.LOT) {
      throw new ValidationException({
        label: 'Not Tracked by Lot',
        detail: `The size of ${unit.symbol} can only vary by batch on an item tracked by lot.`,
        errors: [{ field: 'sizeKind', message: 'The item must be tracked by lot' }],
      });
    }
    const other = await this.repository.findUnitByBatch(inventoryItemId);
    if (other && other.id !== excludeId) {
      throw new ValidationException({
        label: 'Another Unit Varies by Batch',
        detail: `${other.symbol} already varies by batch on this item, and a batch is measured in one unit.`,
        errors: [{ field: 'sizeKind', message: `${other.symbol} already varies by batch` }],
      });
    }
    if (sizeKind !== UomSizeKindValues.PIECES_BY_BATCH) return;
    if (unit.decimals > 0) {
      throw new ValidationException({
        label: 'Pieces Are Whole',
        detail: `${unit.symbol} takes ${pluralize('decimal', unit.decimals, true)}, and pieces are counted in whole numbers.`,
        errors: [{ field: 'uomId', message: 'Pick a unit with no decimals' }],
      });
    }
    if (await this.repository.hasStock(inventoryItemId)) {
      throw new ConflictException({
        label: 'Stock on Hand',
        detail: `This item has stock that was never counted in ${unit.symbol}. Use up or write off the stock first.`,
        errors: [{ field: 'sizeKind', message: 'The item has stock on hand' }],
      });
    }
  }

  // What a pack was entered to weigh and measure as it is kept, or a refusal naming what is wrong with it
  private async storedFigures(entered: PackFigures): Promise<Partial<ItemFigures>> {
    const units = await this.repository.findFigureUnits(figureUnitIds([entered]));
    const { figures, errors } = storedItemFigures(entered, units);
    if (errors.length > 0) throw new ValidationException({ label: 'Check the Figures', errors });
    return figures;
  }

  // What each conversion's pack weighs and measures as it was entered, in the rows' order
  private async figureEntriesOf(rows: InventoryItemUomConversion[]): Promise<ItemFigureEntries[]> {
    const units = await this.repository.findFigureUnits(figureUnitIds(rows));
    return rows.map((row) => itemFigureEntries({ ...row, netWeight: null, netWeightUomId: null }, units));
  }
}

// Returns how a conversion is sized as it is kept: fixed unless told otherwise, with an allowed difference only by batch
function resolveSizing(dto: BatchSizing): { sizeKind: UomSizeKind; tolerancePercent: number | null } {
  const sizeKind = dto.sizeKind ?? UomSizeKindValues.FIXED;
  const tolerancePercent = dto.tolerancePercent ?? null;
  if (sizeKind === UomSizeKindValues.FIXED && tolerancePercent !== null) {
    throw new ValidationException({
      detail: 'A unit of fixed size is the same for every batch, so it takes no allowed difference.',
      errors: [{ field: 'tolerancePercent', message: 'Only for a size that varies by batch' }],
    });
  }
  return { sizeKind, tolerancePercent };
}

// Validates a positive-integer conversion pair. One side of a fixed size must be 1 to keep ratios canonical; a usual
// size is any two whole numbers, such as 10 wheels = 103 kg
function validateConversionPair(pair: ConversionPair, sizeKind: UomSizeKind): void {
  if (!Number.isInteger(pair.primaryUomQty) || pair.primaryUomQty <= 0) {
    throw new ValidationException({
      detail: 'primaryUomQty must be a positive integer.',
      errors: [{ field: 'primaryUomQty', message: 'Must be a positive integer.' }],
    });
  }
  if (!Number.isInteger(pair.uomQty) || pair.uomQty <= 0) {
    throw new ValidationException({
      detail: 'uomQty must be a positive integer.',
      errors: [{ field: 'uomQty', message: 'Must be a positive integer.' }],
    });
  }
  if (sizeKind === UomSizeKindValues.FIXED && pair.primaryUomQty !== 1 && pair.uomQty !== 1) {
    throw new ValidationException({
      detail: 'One side of the ratio must be 1 (e.g. 1:10 or 50:1).',
    });
  }
}

// Validates that one of the unit comes to the primary unit exactly at the decimals that unit takes (3 strip = 1 tab
// would hold a third of a tablet each)
function validateExactSize(pair: ConversionPair, unitSymbol: string, primaryUnit: PrimaryUnit): void {
  const size = new Decimal(pair.primaryUomQty).dividedBy(pair.uomQty);
  if (fitsDecimals(size, primaryUnit.decimals)) return;
  const exactness =
    primaryUnit.decimals === 0
      ? 'a whole number'
      : `an exact amount to ${pluralize('decimal', primaryUnit.decimals, true)}`;
  throw new ValidationException({
    detail: `1 ${unitSymbol} must come to ${exactness} of ${primaryUnit.symbol}; ${pair.uomQty} ${unitSymbol} = ${pair.primaryUomQty} ${primaryUnit.symbol} makes it ${size.toDecimalPlaces(6).toString()}.`,
    errors: [{ field: 'uomQty', message: `1 ${unitSymbol} must be ${exactness} of ${primaryUnit.symbol}` }],
  });
}

// Returns how many primary units one of the unit comes to
function pairToSize(pair: ConversionPair): Decimal {
  return new Decimal(pair.primaryUomQty).dividedBy(pair.uomQty);
}
