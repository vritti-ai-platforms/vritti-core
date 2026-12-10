import { type JoinPlan, UomDomainService } from '@domain/uom/services/uom.service';
import type { UomDimensionDto } from '@domain/uom-dimensions/dto/entity/uom-dimension.dto';
import type { CreateUomDimensionDto } from '@domain/uom-dimensions/dto/request/create-uom-dimension.dto';
import type {
  UomToBaseConversionDto,
  UpdateUomDimensionDto,
} from '@domain/uom-dimensions/dto/request/update-uom-dimension.dto';
import { UomDimensionsDomainService } from '@domain/uom-dimensions/services/uom-dimensions.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgUomDimensionsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly dimensions: UomDimensionsDomainService,
    private readonly units: UomDomainService,
  ) {}

  // Creates a dimension
  create(dto: CreateUomDimensionDto): Promise<CreateResponseDto<UomDimensionDto>> {
    return this.dimensions.create(dto);
  }

  // Updates a dimension, joining its base units into the one picked when it is marked physical
  async update(dto: UpdateUomDimensionDto): Promise<SuccessResponseDto> {
    const { id, baseUnitId, conversions, ...fields } = dto;
    const dimension = await this.dimensions.findById(id);
    const join =
      fields.isPhysical && !dimension.isPhysical
        ? await this.planBaseUnitsJoin(dimension, baseUnitId, conversions ?? [])
        : null;
    return this.database.runInTransaction(async () => {
      const result = await this.dimensions.update(id, fields);
      if (join) await this.units.joinUnits(join);
      return result;
    });
  }

  // Finds a dimension by ID
  findById(id: string): Promise<UomDimensionDto> {
    return this.dimensions.findById(id);
  }

  // Returns how many dimensions there are
  count(): Promise<{ count: number }> {
    return this.dimensions.count();
  }

  // Returns the dimensions, optionally filtered by search
  list(search?: string): Promise<UomDimensionDto[]> {
    return this.dimensions.list(search);
  }

  // Deletes a dimension by ID
  delete(id: string): Promise<SuccessResponseDto> {
    return this.dimensions.delete(id);
  }

  // Plans every base unit of the dimension but the picked one deriving from it at its given size
  private async planBaseUnitsJoin(
    dimension: UomDimensionDto,
    baseUnitId: string | undefined,
    conversions: UomToBaseConversionDto[],
  ): Promise<JoinPlan | null> {
    const bases = await this.units.findBaseUnitsOfDimension(dimension.id);
    if (bases.length <= 1) return null;
    const base = bases.find((unit) => unit.id === baseUnitId);
    if (!base) {
      throw new BadRequestException({
        label: 'Pick The Base Unit',
        detail: `${dimension.name} has ${bases.length} base units (${bases.map((unit) => unit.symbol).join(', ')}). Pick the one the others derive from.`,
        errors: [{ field: 'baseUnitId', message: 'Pick the base unit' }],
      });
    }
    const others = bases.filter((unit) => unit.id !== base.id);
    const joins = others.map((unit) => ({ unit, ratio: conversions.find((row) => row.uomId === unit.id) }));
    const missing = joins.filter((join) => !join.ratio).map((join) => join.unit.symbol);
    if (missing.length > 0) {
      throw new BadRequestException({
        label: 'Sizes Missing',
        detail: `Give the size of ${missing.join(', ')} in ${base.symbol}.`,
        errors: [{ field: 'conversions', message: `Sizes in ${base.symbol} needed` }],
      });
    }
    return this.units.planJoin(
      base,
      joins.flatMap((join) => (join.ratio ? [{ unit: join.unit, ratio: join.ratio }] : [])),
    );
  }
}
