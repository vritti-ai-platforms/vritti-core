import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { UomMeasureDto } from '@domain/uom/dto/entity/uom-measure.dto';
import type { CreateUomMeasureDto } from '@domain/uom/dto/request/create-uom-measure.dto';
import type { UpdateUomMeasureDto } from '@domain/uom/dto/request/update-uom-measure.dto';
import { UomDomainRepository } from '@domain/uom/repositories/uom.repository';
import { UomMeasuresDomainRepository } from '@domain/uom/repositories/uom-measures.repository';
import {
  codeOfListedUnitException,
  measureInListException,
  measureNameInUseException,
  standardMeasureIsFixedException,
  symbolInUseException,
  symbolOfListedUnitException,
} from '@domain/uom/uom.errors';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  UomActivityActionValues,
  UomMeasureActivityActionValues,
  uomActivitySubject,
  uomMeasureActivitySubject,
} from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';
import { findStandardMeasure, findStandardUnit, findStandardUnitBySymbol, STANDARD_MEASURES } from '@/db/schema';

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

    // Check the name, then the main unit's symbol and code
    const listedMeasure = STANDARD_MEASURES.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
    if (listedMeasure) throw measureInListException(listedMeasure.name);
    if (sameName) throw measureNameInUseException(sameName.name);
    const listedSymbol = findStandardUnitBySymbol(mainUnit.symbol);
    if (listedSymbol) throw symbolOfListedUnitException(listedSymbol);
    if (sameSymbol) throw symbolInUseException(mainUnit.symbol, sameSymbol.name);
    const listedCode = mainUnit.unCode ? findStandardUnit(mainUnit.unCode) : undefined;
    if (listedCode) throw codeOfListedUnitException(listedCode);

    return this.database.runInTransaction(async () => {
      const measure = await this.measuresRepository.create({ name });
      const unit = await this.unitsRepository.create({ ...mainUnit, measureId: measure.id });
      await this.activitiesService.recordMany([
        {
          subject: uomMeasureActivitySubject(measure.id),
          entry: { action: UomMeasureActivityActionValues.ADDED, params: {} },
        },
        {
          subject: uomActivitySubject(unit.id),
          entry: {
            action: UomActivityActionValues.ADDED,
            params: {
              measure: { id: measure.id, name: measure.name },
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
    const [measure, sameName] = await Promise.all([
      this.measuresRepository.query.findFirst({ where: { id } }),
      this.measuresRepository.findByName(name),
    ]);
    if (!measure) throw new NotFoundException('Measure not found.');

    // Check
    if (measure.standardCode !== null) throw standardMeasureIsFixedException(measure.name);
    const listedMeasure = STANDARD_MEASURES.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
    if (listedMeasure) throw measureInListException(listedMeasure.name);
    if (sameName && sameName.id !== id) throw measureNameInUseException(sameName.name);

    const changes = changesBetween({ name: measure.name }, { name });
    if (changes.length > 0) {
      await this.database.runInTransaction(async () => {
        await this.measuresRepository.update(id, { name });
        await this.activitiesService.record(uomMeasureActivitySubject(id), {
          action: UomMeasureActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      });
    }
    return { success: true, message: `Measure "${name}" updated.` };
  }

  // Returns a measure by its key: a standard code, whether or not any of its units are added, or an own measure's id
  async findByKey(key: string): Promise<UomMeasureDto> {
    const [measure] = await this.measuresRepository.findWithUse(key);
    const listedMeasure = findStandardMeasure(measure?.standardCode ?? key);
    if (listedMeasure) return UomMeasureDto.fromStandard(listedMeasure, measure);
    if (!measure) throw new NotFoundException('Measure not found.');
    return UomMeasureDto.fromOwn(measure, measure);
  }

  // Returns the standard list's measures and the organization's own, narrowed by a search
  async list(search?: string): Promise<UomMeasureDto[]> {
    return UomMeasureDto.listFrom(await this.measuresRepository.findWithUse(), search);
  }

  // Deletes a measure of the organization's own that nothing is measured in, as the user
  async delete(id: string): Promise<SuccessResponseDto> {
    const [measure] = await this.measuresRepository.findWithUse(id);
    if (!measure) throw new NotFoundException('Measure not found.');

    // Check
    if (measure.standardCode !== null) throw standardMeasureIsFixedException(measure.name);
    if (measure.unitsOn > 0 || measure.isUsed) {
      throw new ConflictException({
        label: 'Measure In Use',
        detail: `${measure.name} still has units, or a property measures in it. Remove those first.`,
      });
    }

    await this.database.runInTransaction(async () => {
      await this.activitiesService.record(uomMeasureActivitySubject(id), {
        action: UomMeasureActivityActionValues.REMOVED,
        params: {},
      });
      await this.measuresRepository.delete(id);
    });
    return { success: true, message: `Measure "${measure.name}" removed.` };
  }
}
