import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException, ValidationException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { inventoryItemUomConversions, uom } from '@/db/schema';

interface ConversionPair {
  primaryUomQty: number;
  uomQty: number;
}

interface PackMeasures {
  weight?: number | null;
  volume?: number | null;
  length?: number | null;
  width?: number | null;
  height?: number | null;
}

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
    dto: { uomId: string } & ConversionPair & PackMeasures,
    uomContext: { baseUnitId: string | null; name: string; symbol: string },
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

    validateConversionPair(dto);
    validateExactSize(dto, uomContext.symbol, primaryUnit);

    const existing = await this.repository.findByInventoryItemAndUom(inventoryItemId, dto.uomId);
    if (existing) {
      throw new ValidationException({
        detail: 'A conversion for this unit already exists on this item.',
        errors: [{ field: 'uomId', message: 'A conversion for this unit already exists on this item.' }],
      });
    }

    const uomConversion = await this.repository.create({
      inventoryItemId,
      uomId: dto.uomId,
      primaryUomQty: dto.primaryUomQty,
      uomQty: dto.uomQty,
      weight: dto.weight,
      volume: dto.volume,
      length: dto.length,
      width: dto.width,
      height: dto.height,
    });
    this.logger.log(
      `Created UOM conversion for inventory item ${inventoryItemId}: uomId=${dto.uomId}, primaryUomQty=${dto.primaryUomQty}, uomQty=${dto.uomQty}`,
    );
    return {
      success: true,
      message: 'UOM conversion created successfully.',
      data: InventoryItemUomConversionDto.from({
        ...uomConversion,
        uomName: uomContext.name,
        uomSymbol: uomContext.symbol,
      }),
    };
  }

  // Updates an existing UOM conversion's ratio and its per-pack weight, volume and dimensions
  async update(id: string, dto: ConversionPair & PackMeasures): Promise<SuccessResponseDto> {
    const existing = await this.repository.findByIdWithUom(id);
    if (!existing) throw new NotFoundException('UOM conversion not found.');

    validateConversionPair(dto);
    const primaryUnit = await this.repository.findInventoryItemPrimaryUom(existing.inventoryItemId);
    if (!primaryUnit) throw new NotFoundException('Inventory item not found.');
    validateExactSize(dto, existing.uomSymbol, primaryUnit);
    const sizeChanges = !pairToSize(dto).eq(pairToSize(existing));
    if (sizeChanges && (await this.repository.isGroupInUse(existing.inventoryItemId, existing.uomGroupId))) {
      throw new ConflictException({
        label: 'Conversion In Use',
        detail: `${existing.uomSymbol} is already used for this item, so its size can't change.`,
        errors: [{ field: 'uomQty', message: `${existing.uomSymbol} is in use` }],
      });
    }

    await this.repository.update(id, {
      primaryUomQty: dto.primaryUomQty,
      uomQty: dto.uomQty,
      weight: dto.weight,
      volume: dto.volume,
      length: dto.length,
      width: dto.width,
      height: dto.height,
      updatedAt: new Date(),
    });
    this.logger.log(`Updated UOM conversion ${id}: primaryUomQty=${dto.primaryUomQty}, uomQty=${dto.uomQty}`);
    return { success: true, message: 'UOM conversion updated successfully.' };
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

    const [usedGroups, displayGroup] = await Promise.all([
      this.repository.findUnitGroupsInUse(inventoryItemId).then((ids) => new Set(ids)),
      this.repository.findInventoryItemDisplayUnitGroup(inventoryItemId),
    ]);

    return {
      result: result.map((row) =>
        InventoryItemUomConversionDto.from(row, usedGroups.has(row.uomGroupId), row.uomGroupId === displayGroup),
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
}

// Validates a positive-integer conversion pair. One side must be 1 to keep ratios canonical.
function validateConversionPair(pair: ConversionPair): void {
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
  if (pair.primaryUomQty !== 1 && pair.uomQty !== 1) {
    throw new ValidationException({
      detail: 'One side of the ratio must be 1 (e.g. 1:10 or 50:1).',
    });
  }
}

// Validates that one of the unit comes to the primary unit exactly at the 3 places quantities keep, and to a whole
// number of it where the primary unit takes no decimals (3 strip = 1 tab would hold a third of a tablet each)
function validateExactSize(pair: ConversionPair, unitSymbol: string, primaryUnit: PrimaryUnit): void {
  const size = new Decimal(pair.primaryUomQty).dividedBy(pair.uomQty);
  if (primaryUnit.allowDecimal ? size.toDecimalPlaces(3).eq(size) : size.isInteger()) return;
  const exactness = primaryUnit.allowDecimal ? 'an exact amount to 3 decimals' : 'a whole number';
  throw new ValidationException({
    detail: `1 ${unitSymbol} must come to ${exactness} of ${primaryUnit.symbol}; ${pair.uomQty} ${unitSymbol} = ${pair.primaryUomQty} ${primaryUnit.symbol} makes it ${size.toDecimalPlaces(6).toString()}.`,
    errors: [{ field: 'uomQty', message: `1 ${unitSymbol} must be ${exactness} of ${primaryUnit.symbol}` }],
  });
}

// Returns how many primary units one of the unit comes to
function pairToSize(pair: ConversionPair): Decimal {
  return new Decimal(pair.primaryUomQty).dividedBy(pair.uomQty);
}
