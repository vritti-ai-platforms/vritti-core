import type { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import type { CreatePropertyDto } from '@commerce/properties/dto/request/create-property.dto';
import type { SetPropertyAllowedNumbersDto } from '@commerce/properties/dto/request/set-property-allowed-numbers.dto';
import type { UpdatePropertyDto } from '@commerce/properties/dto/request/update-property.dto';
import type { UpsertPropertyValuesDto } from '@commerce/properties/dto/request/upsert-property-values.dto';
import type { CreatedPropertyResponseDto } from '@commerce/properties/dto/response/created-property-response.dto';
import type { PropertyResponseDto } from '@commerce/properties/dto/response/property-response.dto';
import type { PropertyTableResponseDto } from '@commerce/properties/dto/response/property-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { CommerceActivityFeatureValues, propertyActivitySubject } from '@vritti/commerce-activities';

@Injectable()
export class PropertiesGatewayService {
  private readonly logger = new Logger(PropertiesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly activities: ActivitiesGatewayService,
  ) {}

  // Creates a property of the organization
  create(dto: CreatePropertyDto): Promise<CreateResponseDto<CreatedPropertyResponseDto>> {
    this.logger.log(`org.properties.create — code: ${dto.code}, type: ${dto.type}`);
    return this.nats.send('commerce', 'org.properties.create', dto);
  }

  // Updates a property by ID
  update(id: string, dto: UpdatePropertyDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.properties.update — id: ${id}`);
    return this.nats.send('commerce', 'org.properties.update', { id, ...dto });
  }

  // Replaces a value list property's values
  upsertValues(id: string, dto: UpsertPropertyValuesDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.properties.values.upsert — propertyId: ${id}, count: ${dto.values.length}`);
    return this.nats.send('commerce', 'org.properties.values.upsert', { propertyId: id, values: dto.values });
  }

  // Replaces the numbers a number property offers to pick from
  setAllowedNumbers(id: string, dto: SetPropertyAllowedNumbersDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.properties.allowedNumbers.set — propertyId: ${id}, count: ${dto.numbers.length}`);
    return this.nats.send('commerce', 'org.properties.allowedNumbers.set', { propertyId: id, ...dto });
  }

  // Switches a property on or off
  setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.properties.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.properties.setActive', { id, isActive });
  }

  // Finds a property with its values by ID
  findById(id: string): Promise<PropertyResponseDto> {
    this.logger.log(`org.properties.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.properties.findById', { id });
  }

  // Returns paginated, filtered and sorted properties for the data table
  async findForTable(userId: string): Promise<PropertyTableResponseDto> {
    this.logger.log('org.properties.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-properties');
    const { result, count } = await this.nats.send<{ result: PropertyResponseDto[]; count: number }>(
      'commerce',
      'org.properties.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns the newest activities on every property and who did each, as the user's saved context asks
  findActivities(query: ActivityPageQueryDto, orgId: string, userId: string): Promise<ActivityPageResponseDto> {
    return this.activities.findFeaturePage('org', orgId, userId, CommerceActivityFeatureValues.PROPERTIES, query);
  }

  // Returns the properties activity calendar: the first and last activity, counted by the hour or the day
  findActivityCalendar(query: ActivityCalendarQueryDto, userId: string): Promise<ActivityCalendarResponseDto> {
    return this.activities.findFeatureCalendar('org', userId, CommerceActivityFeatureValues.PROPERTIES, query);
  }

  // Returns the newest activities on one property and who did each, as the user's saved context asks
  findPropertyActivities(
    id: string,
    query: ActivityPageQueryDto,
    orgId: string,
    userId: string,
  ): Promise<ActivityPageResponseDto> {
    return this.activities.findPage('org', orgId, userId, propertyActivitySubject(id), query);
  }

  // Returns one property's activity calendar: the first and last activity, counted by the hour or the day
  findPropertyActivityCalendar(
    id: string,
    query: ActivityCalendarQueryDto,
    userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    return this.activities.findCalendar('org', userId, propertyActivitySubject(id), query);
  }

  // Deletes a property no category, offering or variant uses
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.properties.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.properties.delete', { id });
  }
}
