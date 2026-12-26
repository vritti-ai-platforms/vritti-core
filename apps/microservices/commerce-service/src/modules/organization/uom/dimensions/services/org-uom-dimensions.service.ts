import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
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
import { UomDimensionActivityActionValues, uomDimensionActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgUomDimensionsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly dimensions: UomDimensionsDomainService,
    private readonly units: UomDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a dimension, as the user
  create(dto: CreateUomDimensionDto): Promise<CreateResponseDto<UomDimensionDto>> {
    return this.database.runInTransaction(async () => {
      const result = await this.dimensions.create(dto);
      await this.activitiesService.record(uomDimensionActivitySubject(result.data.id), {
        action: UomDimensionActivityActionValues.CREATED,
        params: { code: result.data.code, isPhysical: result.data.isPhysical },
      });
      return result;
    });
  }

  // Updates a dimension, joining its base units into the one picked when it is marked physical, as the user
  async update(dto: UpdateUomDimensionDto): Promise<SuccessResponseDto> {
    const { id, baseUnitId, conversions, ...fields } = dto;
    const dimension = await this.dimensions.findById(id);
    const madePhysical = fields.isPhysical === true && !dimension.isPhysical;
    const join = madePhysical ? await this.planBaseUnitsJoin(dimension, baseUnitId, conversions ?? []) : null;
    const before = {
      code: dimension.code,
      name: dimension.name,
      description: dimension.description,
      isPhysical: dimension.isPhysical,
      measure: dimension.measure,
      measureBaseSize: dimension.measureBaseSize,
    };
    const changes = changesBetween(before, fields).filter((change) => !(madePhysical && change.field === 'isPhysical'));
    return this.database.runInTransaction(async () => {
      const result = await this.dimensions.update(id, fields);
      if (join) await this.units.joinUnits(join);
      if (changes.length > 0) {
        await this.activitiesService.record(uomDimensionActivitySubject(id), {
          action: UomDimensionActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      if (madePhysical) {
        await this.activitiesService.record(uomDimensionActivitySubject(id), {
          action: UomDimensionActivityActionValues.MADE_PHYSICAL,
          params: {
            baseUnit: join && { id: join.base.id, name: `${join.base.name} (${join.base.symbol})` },
            joinedUnits: (join?.moves ?? []).map(({ unit, ratio }) => ({
              id: unit.id,
              name: `${unit.name} (${unit.symbol})`,
              baseUomQty: ratio.baseUomQty,
              uomQty: ratio.uomQty,
            })),
          },
        });
      }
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

  // Deletes a dimension by ID, as the user
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomDimensionActivitySubject(id), {
        action: UomDimensionActivityActionValues.DELETED,
        params: {},
      });
      return this.dimensions.delete(id);
    });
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
