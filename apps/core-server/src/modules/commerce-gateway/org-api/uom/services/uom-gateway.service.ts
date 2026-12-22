import type { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import type { CreateUomDto } from '@commerce/uom/dto/request/create-uom.dto';
import type { CreateUomDimensionDto } from '@commerce/uom/dto/request/create-uom-dimension.dto';
import type { UpdateUomDto } from '@commerce/uom/dto/request/update-uom.dto';
import type { UpdateUomDimensionDto } from '@commerce/uom/dto/request/update-uom-dimension.dto';
import type { UomDimensionCountResponseDto } from '@commerce/uom/dto/response/uom-dimension-count-response.dto';
import type { UomDimensionResponseDto } from '@commerce/uom/dto/response/uom-dimension-response.dto';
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

  // Creates a new UOM
  async create(dto: CreateUomDto): Promise<CreateResponseDto<UomResponseDto>> {
    this.logger.log(`uom.create — name: ${dto.name}, symbol: ${dto.symbol}`);
    return this.nats.send('commerce', 'org.uom.create', dto);
  }

  // Creates a new dimension
  async createDimension(dto: CreateUomDimensionDto): Promise<CreateResponseDto<UomDimensionResponseDto>> {
    this.logger.log(`uom.dimensions.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.uom.dimensions.create', dto);
  }

  // Updates a UOM by ID
  async update(id: string, dto: UpdateUomDto): Promise<SuccessResponseDto> {
    this.logger.log(`uom.update — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.update', { id, ...dto });
  }

  // Updates a dimension by ID
  async updateDimension(id: string, dto: UpdateUomDimensionDto): Promise<SuccessResponseDto> {
    this.logger.log(`uom.dimensions.update — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.dimensions.update', { id, ...dto });
  }

  // Returns a single UOM by ID
  async findById(id: string): Promise<UomResponseDto> {
    this.logger.log(`uom.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.findById', { id });
  }

  // Returns a dimension by ID
  async findDimensionById(id: string): Promise<UomDimensionResponseDto> {
    this.logger.log(`uom.dimensions.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.dimensions.findById', { id });
  }

  // Returns paginated UOMs for the data table, scoped to a dimension
  async findForTable(userId: string, dimensionId: string): Promise<UomTableResponseDto> {
    this.logger.log(`uom.table — dimensionId: ${dimensionId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, `commerce-uom-${dimensionId}`);

    const { result, count } = await this.nats.send<{ result: UomResponseDto[]; count: number }>(
      'commerce',
      'org.uom.table',
      { ...state, dimensionId },
    );

    return { result, count, state, activeViewId };
  }

  // Keyset/cursor Relay connection of a dimension's units for the mobile infinite feed (GraphQL-only).
  async findForFeed(query: { dimensionId: string; limit?: number; cursor?: string }): Promise<{
    edges: { cursor: string; node: UomResponseDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`uom.feed — dimensionId: ${query.dimensionId}`);
    return this.nats.send('commerce', 'org.uom.feed', query);
  }

  // Returns base units, optionally filtered by search
  async findBaseUnits(search?: string): Promise<UomResponseDto[]> {
    this.logger.log('uom.base');
    return this.nats.send('commerce', 'org.uom.base', { search });
  }

  // Returns derived units for a given base unit
  async findDerivedUnits(baseUnitId: string): Promise<UomResponseDto[]> {
    this.logger.log(`uom.derived — baseUnitId: ${baseUnitId}`);
    return this.nats.send('commerce', 'org.uom.derived', { baseUnitId });
  }

  // Returns dimensions, optionally filtered by search
  async listDimensions(search?: string): Promise<UomDimensionResponseDto[]> {
    this.logger.log('uom.dimensions.list');
    return this.nats.send('commerce', 'org.uom.dimensions.list', { search });
  }

  // Returns total UOM dimension count
  async countDimensions(): Promise<UomDimensionCountResponseDto> {
    this.logger.log('uom.dimensions.count');
    return this.nats.send('commerce', 'org.uom.dimensions.count', {});
  }

  // Returns the newest activities on the units and dimensions and who did each, as the user's saved context asks
  findActivities(query: ActivityPageQueryDto, orgId: string, userId: string): Promise<ActivityPageResponseDto> {
    return this.activities.findFeaturePage('org', orgId, userId, CommerceActivityFeatureValues.UOM, query);
  }

  // Returns the units of measure activity calendar: the first and last activity, counted by the hour or the day
  findActivityCalendar(query: ActivityCalendarQueryDto, userId: string): Promise<ActivityCalendarResponseDto> {
    return this.activities.findFeatureCalendar('org', userId, CommerceActivityFeatureValues.UOM, query);
  }

  // Deletes a UOM by ID
  async delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`uom.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.delete', { id });
  }

  // Deletes a dimension by ID
  async deleteDimension(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`uom.dimensions.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.uom.dimensions.delete', { id });
  }
}
