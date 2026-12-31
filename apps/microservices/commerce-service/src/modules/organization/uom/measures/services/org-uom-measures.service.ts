import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { UomMeasureDto } from '@domain/uom/dto/entity/uom-measure.dto';
import type { CreateUomMeasureDto } from '@domain/uom/dto/request/create-uom-measure.dto';
import type { UpdateUomMeasureDto } from '@domain/uom/dto/request/update-uom-measure.dto';
import { UomDomainRepository } from '@domain/uom/repositories/uom.repository';
import { UomMeasuresDomainRepository } from '@domain/uom/repositories/uom-measures.repository';
import {
  assertMeasureNameFree,
  assertMeasureUnused,
  listMeasures,
  measureKeyColumns,
  measureRefOf,
  requireOwnMeasure,
} from '@domain/uom/rules/measure-rules';
import { assertSymbolFree, assertSymbolNotListed, assertUnCodeFree } from '@domain/uom/rules/unit-rules';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  UomActivityActionValues,
  UomDimensionActivityActionValues,
  uomActivitySubject,
  uomDimensionActivitySubject,
} from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgUomMeasuresService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly measuresRepository: UomMeasuresDomainRepository,
    private readonly unitsRepository: UomDomainRepository,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a measure of the organization's own with its main unit, as the user
  async create({ name, mainUnit }: CreateUomMeasureDto): Promise<CreateResponseDto<UomMeasureDto>> {
    const [sameName, sameSymbol] = await Promise.all([
      this.measuresRepository.findByName(name),
      this.unitsRepository.query.findFirst({ columns: { name: true }, where: { symbol: mainUnit.symbol } }),
    ]);
    assertMeasureNameFree(name, sameName);
    assertSymbolNotListed(mainUnit.symbol);
    assertSymbolFree(mainUnit.symbol, sameSymbol);
    assertUnCodeFree(mainUnit.unCode);

    return this.database.runInTransaction(async () => {
      const measure = await this.measuresRepository.create({ name });
      const unit = await this.unitsRepository.create({ ...mainUnit, measureId: measure.id });
      await this.activitiesService.recordMany([
        {
          subject: uomDimensionActivitySubject(measure.id),
          entry: { action: UomDimensionActivityActionValues.ADDED, params: {} },
        },
        {
          subject: uomActivitySubject(unit.id),
          entry: {
            action: UomActivityActionValues.ADDED,
            params: {
              dimension: { id: measure.id, name: measure.name },
              baseUnit: null,
              baseUomQty: unit.baseUomQty,
              uomQty: unit.uomQty,
              tookOver: null,
            },
          },
        },
      ]);
      return {
        success: true,
        message: `Measure "${measure.name}" added, with ${unit.name} (${unit.symbol}) as its main unit.`,
        data: UomMeasureDto.fromOwn(measure, { mainUnitSymbol: unit.symbol, unitsOn: 1, isUsed: false }),
      };
    });
  }

  // Renames a measure of the organization's own, as the user
  async update({ id, name }: UpdateUomMeasureDto): Promise<SuccessResponseDto> {
    const [row, sameName] = await Promise.all([
      this.measuresRepository.query.findFirst({ where: { id } }),
      this.measuresRepository.findByName(name),
    ]);
    const measure = requireOwnMeasure(row);
    assertMeasureNameFree(name, sameName?.id === id ? undefined : sameName);

    const changes = changesBetween({ name: measure.name }, { name });
    if (changes.length > 0) {
      await this.database.runInTransaction(async () => {
        await this.measuresRepository.update(id, { name });
        await this.activitiesService.record(uomDimensionActivitySubject(id), {
          action: UomDimensionActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      });
    }
    return { success: true, message: `Measure "${name}" updated.` };
  }

  // Returns a measure by its key: a standard code, whether or not any of its units are added, or an own measure's id
  async findByKey(key: string): Promise<UomMeasureDto> {
    const [found] = await this.measuresRepository.findWithUse(measureKeyColumns(key));
    const { standard, row } = measureRefOf(key, found);
    return standard ? UomMeasureDto.fromStandard(standard, row) : UomMeasureDto.fromOwn(row, row);
  }

  // Returns the standard list's measures and the organization's own, narrowed by a search
  async list(search?: string): Promise<UomMeasureDto[]> {
    return listMeasures(await this.measuresRepository.findWithUse(), search);
  }

  // Deletes a measure of the organization's own that nothing is measured in, as the user
  async delete(id: string): Promise<SuccessResponseDto> {
    const [found] = await this.measuresRepository.findWithUse({ id });
    const measure = requireOwnMeasure(found);
    assertMeasureUnused(measure);
    await this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomDimensionActivitySubject(id), {
        action: UomDimensionActivityActionValues.REMOVED,
        params: {},
      });
      await this.measuresRepository.delete(id);
    });
    return { success: true, message: `Measure "${measure.name}" removed.` };
  }
}
