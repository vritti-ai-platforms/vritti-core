import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { UomMeasureDto } from '@domain/uom/dto/entity/uom-measure.dto';
import { NewUomKindValues } from '@domain/uom/dto/request/create-uom.dto';
import type { CreateUomMeasureDto } from '@domain/uom/dto/request/create-uom-measure.dto';
import type { UpdateUomMeasureDto } from '@domain/uom/dto/request/update-uom-measure.dto';
import { UomMeasuresDomainService } from '@domain/uom/services/uom-measures.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { UomDimensionActivityActionValues, uomDimensionActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';
import { OrgUomService } from '../../root/services/org-uom.service';

@Injectable()
export class OrgUomMeasuresService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly measures: UomMeasuresDomainService,
    private readonly orgUomService: OrgUomService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a measure of the organization's own with its main unit, as the user
  create({ name, mainUnit }: CreateUomMeasureDto): Promise<CreateResponseDto<UomMeasureDto>> {
    return this.database.runInTransaction(async () => {
      const { data: measure } = await this.measures.create({ name });
      await this.activitiesService.record(uomDimensionActivitySubject(measure.key), {
        action: UomDimensionActivityActionValues.ADDED,
        params: {},
      });
      const { data: unit } = await this.orgUomService.create({
        ...mainUnit,
        kind: NewUomKindValues.MEASURE,
        measure: measure.key,
      });
      return {
        success: true,
        message: `Measure "${measure.name}" added, with ${unit.name} (${unit.symbol}) as its main unit.`,
        data: { ...measure, mainUnitSymbol: unit.symbol, unitsOn: 1, canDelete: false },
      };
    });
  }

  // Renames a measure of the organization's own, as the user
  async update(dto: UpdateUomMeasureDto): Promise<SuccessResponseDto> {
    const before = await this.measures.requireOwn(dto.id);
    const changes = changesBetween({ name: before.name }, { name: dto.name });
    return this.database.runInTransaction(async () => {
      const result = await this.measures.update(dto.id, dto);
      if (changes.length > 0) {
        await this.activitiesService.record(uomDimensionActivitySubject(dto.id), {
          action: UomDimensionActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Returns a measure by its key
  findByKey(key: string): Promise<UomMeasureDto> {
    return this.measures.findByKey(key);
  }

  // Returns the standard list's measures and the organization's own, narrowed by a search
  list(search?: string): Promise<UomMeasureDto[]> {
    return this.measures.list(search);
  }

  // Deletes a measure of the organization's own, as the user
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomDimensionActivitySubject(id), {
        action: UomDimensionActivityActionValues.REMOVED,
        params: {},
      });
      return this.measures.delete(id);
    });
  }
}
