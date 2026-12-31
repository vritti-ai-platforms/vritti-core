import { Injectable, Logger } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  findStandardMeasure,
  STANDARD_MEASURES,
  type StandardMeasureEntry,
  standardTwinOf,
  type UomMeasure,
} from '@/db/schema';
import { UomMeasureDto } from '../dto/entity/uom-measure.dto';
import { UomDomainRepository } from '../repositories/uom.repository';
import { UomMeasuresDomainRepository } from '../repositories/uom-measures.repository';

// A measure named by its key: the standard list's entry with the organization's row for it, if it has one, or an own one
export type MeasureRef =
  | { standard: StandardMeasureEntry; row: UomMeasure | undefined }
  | { standard: null; row: UomMeasure };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class UomMeasuresDomainService {
  private readonly logger = new Logger(UomMeasuresDomainService.name);

  constructor(
    private readonly repository: UomMeasuresDomainRepository,
    private readonly units: UomDomainRepository,
  ) {}

  // Creates a measure of the organization's own; its first unit becomes its main unit
  async create(data: { name: string }): Promise<CreateResponseDto<UomMeasureDto>> {
    await this.assertNameFree(data.name);
    const row = await this.repository.create({ name: data.name });
    this.logger.log(`Created measure: ${row.name}`);
    return {
      success: true,
      message: `Measure "${row.name}" added.`,
      data: UomMeasureDto.fromOwn(row, { mainUnitSymbol: null, unitsOn: 0, isUsed: false }),
    };
  }

  // Renames a measure of the organization's own
  async update(id: string, data: { name: string }): Promise<SuccessResponseDto> {
    const row = await this.requireOwn(id);
    await this.assertNameFree(data.name, row.id);
    await this.repository.update(id, { name: data.name });
    this.logger.log(`Renamed measure ${row.name} to ${data.name}`);
    return { success: true, message: `Measure "${data.name}" updated.` };
  }

  // Returns the organization's row of a standard measure, adding it — or taking over its own measure of that name when
  // the two count in the same main unit — the first time it is needed
  async addStandard(standard: StandardMeasureEntry): Promise<UomMeasure> {
    const on = await this.repository.findByStandardCode(standard.code);
    if (on) return on;
    const own = await this.repository.findByName(standard.name);
    if (!own) return this.repository.create({ standardCode: standard.code, name: standard.name });
    const ownMain = await this.units.findMainUnitOf(own.id);
    const main = standard.units[0];
    if (ownMain && standardTwinOf(standard.units, ownMain)?.unCode !== main.unCode) {
      throw new ConflictException({
        label: 'Your Measure Counts Differently',
        detail: `Your ${own.name} counts in ${ownMain.symbol}, while the standard one counts in ${main.symbol}. Rename yours first.`,
      });
    }
    this.logger.log(`Took over measure ${own.name} as the standard one`);
    return this.repository.update(own.id, { standardCode: standard.code, name: standard.name });
  }

  // Returns a measure by its key — a standard code, whether or not any of its units are on, or an own measure's id
  async findByKey(key: string): Promise<UomMeasureDto> {
    const { standard, row } = await this.requireByKey(key);
    const [use] = row ? await this.repository.findWithUse(row.id) : [];
    return standard ? UomMeasureDto.fromStandard(standard, use) : UomMeasureDto.fromOwn(row, use);
  }

  // Returns the standard list's measures and the organization's own, own ones last, narrowed to names holding the search
  async list(search = ''): Promise<UomMeasureDto[]> {
    const rows = await this.repository.findWithUse();
    const onByCode = new Map(rows.map((row) => [row.standardCode, row]));
    const wanted = search.trim().toLowerCase();
    return [
      ...STANDARD_MEASURES.map((entry) => UomMeasureDto.fromStandard(entry, onByCode.get(entry.code))),
      ...rows.filter((row) => row.standardCode === null).map((row) => UomMeasureDto.fromOwn(row, row)),
    ].filter((measure) => measure.name.toLowerCase().includes(wanted));
  }

  // Returns the measures as options, each under its key and described by its main unit
  async findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    const { search, limit, offset, values, excludeIds } = selectPageOptions(query);
    const matching = (await this.list(search)).filter(
      (measure) => (!values || values.includes(measure.key)) && !excludeIds?.includes(measure.key),
    );
    const start = offset === undefined ? 0 : offset;
    const end = limit === undefined ? matching.length : start + limit;
    return {
      options: matching.slice(start, end).map((measure) => ({
        value: measure.key,
        label: measure.name,
        ...(measure.mainUnitSymbol !== null && { description: `In ${measure.mainUnitSymbol}` }),
      })),
      hasMore: end < matching.length,
    };
  }

  // Finds a measure by its key — a standard code or an own measure's id — or throws NotFoundException
  async requireByKey(key: string): Promise<MeasureRef> {
    const standard = findStandardMeasure(key);
    if (standard) return { standard, row: await this.repository.findByStandardCode(key) };
    const row = UUID.test(key) ? await this.repository.findById(key) : undefined;
    if (!row) throw new NotFoundException('Measure not found.');
    const itsStandard = row.standardCode === null ? undefined : findStandardMeasure(row.standardCode);
    return itsStandard ? { standard: itsStandard, row } : { standard: null, row };
  }

  // Returns a measure of the organization's own or throws; a standard one is not the organization's to change
  async requireOwn(id: string): Promise<UomMeasure> {
    const row = await this.repository.findById(id);
    if (!row) throw new NotFoundException('Measure not found.');
    if (row.standardCode !== null) {
      throw new ConflictException({
        label: 'Standard Measure',
        detail: `${row.name} comes from the standard list, so its name can't change and it can't be removed.`,
      });
    }
    return row;
  }

  // Deletes a measure of the organization's own that holds no units and no property measures in
  async delete(id: string): Promise<SuccessResponseDto> {
    const row = await this.requireOwn(id);
    if (await this.repository.isReferenced(id)) {
      throw new ConflictException({
        label: 'Measure In Use',
        detail: `${row.name} still has units, or a property measures in it. Remove those first.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted measure: ${row.name} (${id})`);
    return { success: true, message: `Measure "${row.name}" removed.` };
  }

  // Removes the organization's row of a standard measure once its last unit is off
  async deleteIfEmpty(id: string): Promise<void> {
    const row = await this.repository.findById(id);
    if (!row || row.standardCode === null || (await this.repository.isReferenced(id))) return;
    await this.repository.delete(id);
  }

  // Refuses a name the standard list or another measure of the organization already has
  private async assertNameFree(name: string, exceptId?: string): Promise<void> {
    const standard = STANDARD_MEASURES.find((entry) => entry.name.toLowerCase() === name.toLowerCase());
    if (standard) {
      throw new ConflictException({
        label: 'Already In The List',
        detail: `${standard.name} is already in the list. Add the units you need there.`,
        errors: [{ field: 'name', message: 'Already in the list' }],
      });
    }
    const other = await this.repository.findByName(name);
    if (!other || other.id === exceptId) return;
    throw new ConflictException({
      label: 'Duplicate Name',
      detail: `A measure named "${other.name}" already exists.`,
      errors: [{ field: 'name', message: 'Already exists' }],
    });
  }
}
