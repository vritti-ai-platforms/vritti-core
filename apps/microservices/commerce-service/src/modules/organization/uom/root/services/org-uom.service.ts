import type { UomDto } from '@domain/uom/dto/entity/uom.dto';
import type { CreateUomDto } from '@domain/uom/dto/request/create-uom.dto';
import type { UpdateUomDto } from '@domain/uom/dto/request/update-uom.dto';
import { type UomDimensionContext, UomDomainService } from '@domain/uom/services/uom.service';
import { UomDimensionsDomainService } from '@domain/uom-dimensions/services/uom-dimensions.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgUomService {
  constructor(
    private readonly units: UomDomainService,
    private readonly dimensions: UomDimensionsDomainService,
  ) {}

  // Creates a unit in its dimension, which must exist
  async create(dto: CreateUomDto): Promise<CreateResponseDto<UomDto>> {
    return this.units.create(dto, await this.dimensionContext(dto.dimensionId));
  }

  // Updates a unit's name, symbol, decimals and, while nothing uses it, its ratio
  async update(dto: UpdateUomDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    return this.units.update(await this.units.requireById(id), data);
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

  // Deletes a unit by ID
  delete(id: string): Promise<SuccessResponseDto> {
    return this.units.delete(id);
  }

  // Reads a dimension as a unit's rules need it; throws when it is missing
  private async dimensionContext(dimensionId: string): Promise<UomDimensionContext> {
    const dimension = await this.dimensions.findById(dimensionId);
    return { id: dimension.id, name: dimension.name, isPhysical: dimension.isPhysical };
  }
}
