import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { UomMeasureDto } from '@domain/uom/dto/entity/uom-measure.dto';
import type { CreateUomMeasureDto } from '@domain/uom/dto/request/create-uom-measure.dto';
import type { UpdateUomMeasureDto } from '@domain/uom/dto/request/update-uom-measure.dto';
import { UomMeasuresDomainService } from '@domain/uom/services/uom-measures.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { UomDimensionActivityActionValues, uomDimensionActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgUomMeasuresService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly measures: UomMeasuresDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a measure of the organization's own, as the user
  create(dto: CreateUomMeasureDto): Promise<CreateResponseDto<UomMeasureDto>> {
    return this.database.runInTransaction(async () => {
      const result = await this.measures.create(dto);
      await this.activitiesService.record(uomDimensionActivitySubject(result.data.key), {
        action: UomDimensionActivityActionValues.CREATED,
        params: {},
      });
      return result;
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

  // Returns the standard list's measures and the organization's own
  list(): Promise<UomMeasureDto[]> {
    return this.measures.list();
  }

  // Deletes a measure of the organization's own, as the user
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomDimensionActivitySubject(id), {
        action: UomDimensionActivityActionValues.DELETED,
        params: {},
      });
      return this.measures.delete(id);
    });
  }
}
