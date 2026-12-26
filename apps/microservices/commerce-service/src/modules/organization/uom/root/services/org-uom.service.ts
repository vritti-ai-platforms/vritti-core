import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import type { UomDto } from '@domain/uom/dto/entity/uom.dto';
import type { CreateUomDto } from '@domain/uom/dto/request/create-uom.dto';
import type { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { type UomDimensionContext, UomDomainService } from '@domain/uom/services/uom.service';
import { UomDimensionsDomainService } from '@domain/uom-dimensions/services/uom-dimensions.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { UomActivityActionValues, uomActivitySubject } from '@vritti/commerce-activities';
import { type ActivityRef, changesBetween } from '@vritti/platform/activity';
import type { Uom } from '@/db/schema';

@Injectable()
export class OrgUomService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly units: UomDomainService,
    private readonly dimensions: UomDimensionsDomainService,
    private readonly variants: OfferingVariantsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a unit in its dimension, which must exist, as the user
  async create(dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    const dimension = await this.dimensionContext(dto.dimensionId);
    const baseUnit = dto.baseUnitId ? await this.units.requireById(dto.baseUnitId) : null;
    return this.database.runInTransaction(async () => {
      const result = await this.units.create(dto, dimension);
      await this.activitiesService.record(uomActivitySubject(result.data.id), {
        action: UomActivityActionValues.CREATED,
        params: {
          dimension: { id: dimension.id, name: dimension.name },
          baseUnit: baseUnit && OrgUomService.unitRef(baseUnit),
          baseUomQty: result.data.baseUomQty,
          uomQty: result.data.uomQty,
        },
      });
      return result;
    });
  }

  // Updates a unit's name, symbol, decimals and, while nothing uses it, its ratio, as the user; a new name or symbol
  // reaches the variants showing a number in the unit
  async update(dto: UpdateUomDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    const before = await this.units.requireById(id);
    return this.database.runInTransaction(async () => {
      const result = await this.units.update(before, data);
      if (
        (data.symbol !== undefined && data.symbol !== before.symbol) ||
        (data.name !== undefined && data.name !== before.name)
      ) {
        await this.variants.refreshFacetsUsingUnit(id);
      }
      const changes = changesBetween(
        OrgUomService.fields(before),
        OrgUomService.fields(await this.units.requireById(id)),
      );
      if (changes.length > 0) {
        await this.activitiesService.record(uomActivitySubject(id), {
          action: UomActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Finds a unit by ID
  findById(id: string): Promise<UomDto> {
    return this.units.findById(id);
  }

  // Returns a dimension's units for the data table
  findForTable(state: TableState & { dimensionId: string }): Promise<{ result: UomDto[]; count: number }> {
    return this.units.findForTable(state);
  }

  // Returns a dimension's units as a keyset feed for the mobile app
  findForFeed(query: { dimensionId: string; limit?: number; cursor?: string }): Promise<{
    edges: { cursor: string; node: UomDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    return this.units.findForFeed(query);
  }

  // Returns base units, optionally filtered by search
  findBaseUnits(search?: string): Promise<UomDto[]> {
    return this.units.findBaseUnits(search);
  }

  // Returns the units derived from a base unit
  findDerivedUnits(baseUnitId: string): Promise<UomDto[]> {
    return this.units.findDerivedUnits(baseUnitId);
  }

  // Deletes a unit by ID, as the user
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomActivitySubject(id), {
        action: UomActivityActionValues.DELETED,
        params: {},
      });
      return this.units.delete(id);
    });
  }

  // Reads a dimension as a unit's rules need it; throws when it is missing
  private async dimensionContext(dimensionId: string): Promise<UomDimensionContext> {
    const dimension = await this.dimensions.findById(dimensionId);
    return { id: dimension.id, name: dimension.name, isPhysical: dimension.isPhysical };
  }

  // Names a unit for an activity as the activity log names it: its name and symbol
  private static unitRef(unit: Uom): ActivityRef {
    return { id: unit.id, name: `${unit.name} (${unit.symbol})` };
  }

  // The fields of a unit an edit can change, as an activity compares them
  private static fields(unit: Uom) {
    return {
      name: unit.name,
      symbol: unit.symbol,
      allowDecimal: unit.allowDecimal,
      baseUomQty: unit.baseUomQty,
      uomQty: unit.uomQty,
    };
  }
}
