import type { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import { type CreateUomDto, NewUomKindValues } from '@commerce/uom/dto/request/create-uom.dto';
import type { CreateUomMeasureDto } from '@commerce/uom/dto/request/create-uom-measure.dto';
import type { UpdateUomDto } from '@commerce/uom/dto/request/update-uom.dto';
import type { UpdateUomMeasureDto } from '@commerce/uom/dto/request/update-uom-measure.dto';
import type { UomMeasureResponseDto } from '@commerce/uom/dto/response/uom-measure-response.dto';
import type { UomResponseDto } from '@commerce/uom/dto/response/uom-response.dto';
import type { UomTableResponseDto } from '@commerce/uom/dto/response/uom-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { CommerceActivityFeatureValues } from '@vritti/commerce-activities';

@Injectable()
export class UomGatewayService {
  private readonly logger = new Logger(UomGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly activities: ActivitiesGatewayService,
  ) {}

  // Adds a unit of the standard list or of the organization's own
  create(dto: CreateUomDto): Promise<CreateResponseDto<UomResponseDto>> {
    this.logger.log(`uom.create — kind: ${dto.kind}`);
    const { kind, ...unit } = dto;
    switch (kind) {
      case NewUomKindValues.STANDARD:
        return this.nats.send('commerce', 'org.uom.createFromList', unit);
      case NewUomKindValues.MEASURE:
        return this.nats.send('commerce', 'org.uom.createInMeasure', unit);
      case NewUomKindValues.PACKING:
        return this.nats.send('commerce', 'org.uom.createPackingUnit', unit);
    }
  }

  // Creates a measure of the organization's own, with its main unit
  createMeasure(dto: CreateUomMeasureDto): Promise<CreateResponseDto<UomMeasureResponseDto>> {
    this.logger.log(`uom.measures.create — name: ${dto.name}`);
    return this.nats.send('commerce', 'org.uom.measures.create', dto);
  }

  // Updates a unit by ID
  update(id: string, dto: UpdateUomDto): Promise<SuccessResponseDto> {
    this.logger.log(`uom.update — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.update', { id, ...dto });
  }

  // Renames a measure of the organization's own
  updateMeasure(id: string, dto: UpdateUomMeasureDto): Promise<SuccessResponseDto> {
    this.logger.log(`uom.measures.update — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.measures.update', { id, ...dto });
  }

  // Returns a unit by ID
  findById(id: string): Promise<UomResponseDto> {
    this.logger.log(`uom.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.findById', { id });
  }

  // Returns a measure by its key: a standard code, or an own measure's id
  findMeasureByKey(key: string): Promise<UomMeasureResponseDto> {
    this.logger.log(`uom.measures.findByKey — key: ${key}`);
    return this.nats.send('commerce', 'org.uom.measures.findByKey', { key });
  }

  // Returns paginated, filtered and sorted units of a measure for the data table
  async findMeasureUnitsForTable(userId: string, measure: string): Promise<UomTableResponseDto> {
    this.logger.log(`uom.measureUnitsTable — measure: ${measure}`);
    // Table slugs take lowercase letters, digits and hyphens; a standard measure's key is a code such as WEIGHT_PER_AREA
    const slug = `commerce-org-uom-measure-${measure.toLowerCase().replaceAll('_', '-')}-units`;
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, slug);
    const { result, count } = await this.nats.send<{ result: UomResponseDto[]; count: number }>(
      'commerce',
      'org.uom.measureUnitsTable',
      { measure, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns paginated, filtered and sorted packing units for the data table
  async findPackingUnitsForTable(userId: string): Promise<UomTableResponseDto> {
    this.logger.log('uom.packingUnitsTable');
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-org-uom-packing-units',
    );
    const { result, count } = await this.nats.send<{ result: UomResponseDto[]; count: number }>(
      'commerce',
      'org.uom.packingUnitsTable',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns a measure's units, or the packing units
  list(measure?: string): Promise<UomResponseDto[]> {
    this.logger.log(`uom.list — measure: ${measure}`);
    return measure
      ? this.nats.send('commerce', 'org.uom.listMeasureUnits', { measure })
      : this.nats.send('commerce', 'org.uom.listPackingUnits', {});
  }

  // Returns what saving a unit reached: the unit, the one it is sized in and its measure
  async findChange(
    unit: UomResponseDto,
  ): Promise<{ unit: UomResponseDto; baseUnit: UomResponseDto | null; measure: UomMeasureResponseDto | null }> {
    const [baseUnit, measure] = await Promise.all([
      unit.baseUnitId !== null ? this.findById(unit.baseUnitId) : null,
      unit.measureId !== null ? this.findMeasureByKey(unit.measureId) : null,
    ]);
    return { unit, baseUnit, measure };
  }

  // Returns the standard list's measures and the organization's own, narrowed by a search
  listMeasures(search?: string): Promise<UomMeasureResponseDto[]> {
    this.logger.log('uom.measures.list');
    return this.nats.send('commerce', 'org.uom.measures.list', { search });
  }

  // Returns the newest activities on the units and measures and who did each, as the user's saved context asks
  findActivities(query: ActivityPageQueryDto, orgId: string, userId: string): Promise<ActivityPageResponseDto> {
    return this.activities.findFeaturePage('org', orgId, userId, CommerceActivityFeatureValues.UOM, query);
  }

  // Returns the units of measure activity calendar: the first and last activity, counted by the hour or the day
  findActivityCalendar(query: ActivityCalendarQueryDto, userId: string): Promise<ActivityCalendarResponseDto> {
    return this.activities.findFeatureCalendar('org', userId, CommerceActivityFeatureValues.UOM, query);
  }

  // Removes a unit by ID; `data` is a listed unit as it can be added again, or null for an own one
  delete(id: string): Promise<SuccessResponseDto & { data: UomResponseDto | null }> {
    this.logger.log(`uom.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.delete', { id });
  }

  // Deletes a measure of the organization's own by ID
  deleteMeasure(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`uom.measures.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.measures.delete', { id });
  }
}
