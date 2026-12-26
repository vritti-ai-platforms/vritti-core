import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CreatePropertyDto } from '@commerce/properties/dto/request/create-property.dto';
import { SetPropertyActiveDto } from '@commerce/properties/dto/request/set-property-active.dto';
import { SetPropertyAllowedNumbersDto } from '@commerce/properties/dto/request/set-property-allowed-numbers.dto';
import { UpdatePropertyDto } from '@commerce/properties/dto/request/update-property.dto';
import { UpsertPropertyValuesDto } from '@commerce/properties/dto/request/upsert-property-values.dto';
import type { CreatedPropertyResponseDto } from '@commerce/properties/dto/response/created-property-response.dto';
import type { PropertyResponseDto } from '@commerce/properties/dto/response/property-response.dto';
import type { PropertyTableResponseDto } from '@commerce/properties/dto/response/property-table-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_PROPERTIES } from '@vritti/commerce-permissions/properties';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateProperty,
  ApiDeleteProperty,
  ApiFindForTableProperties,
  ApiFindPropertiesActivities,
  ApiFindPropertiesActivityCalendar,
  ApiFindPropertyActivities,
  ApiFindPropertyActivityCalendar,
  ApiFindPropertyById,
  ApiSetPropertyActive,
  ApiSetPropertyAllowedNumbers,
  ApiUpdateProperty,
  ApiUpsertPropertyValues,
} from './docs/properties-gateway.docs';
import { PropertiesGatewayService } from './services/properties-gateway.service';

@ApiTags('Commerce - Properties')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_PROPERTIES.featureCode)
@Controller('org/properties')
export class PropertiesGatewayController {
  private readonly logger = new Logger(PropertiesGatewayController.name);

  constructor(private readonly service: PropertiesGatewayService) {}

  // Creates a property of the organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_PROPERTIES.add)
  @ApiCreateProperty()
  create(@Body() dto: CreatePropertyDto): Promise<CreateResponseDto<CreatedPropertyResponseDto>> {
    this.logger.log('POST /commerce-api/org/properties');
    return this.service.create(dto);
  }

  // Updates a property by ID
  @Patch(':id')
  @RequirePermission(ORG_PROPERTIES.edit)
  @ApiUpdateProperty()
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdatePropertyDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/properties/${id}`);
    return this.service.update(id, dto);
  }

  // Replaces a value list property's values
  @Put(':id/values')
  @RequirePermission(ORG_PROPERTIES.edit)
  @ApiUpsertPropertyValues()
  upsertValues(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpsertPropertyValuesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/org/properties/${id}/values`);
    return this.service.upsertValues(id, dto);
  }

  // Replaces the numbers a number property offers to pick from
  @Put(':id/allowed-numbers')
  @RequirePermission(ORG_PROPERTIES.edit)
  @ApiSetPropertyAllowedNumbers()
  setAllowedNumbers(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetPropertyAllowedNumbersDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/org/properties/${id}/allowed-numbers`);
    return this.service.setAllowedNumbers(id, dto);
  }

  // Switches a property on or off
  @Patch(':id/active')
  @RequirePermission(ORG_PROPERTIES.toggle)
  @ApiSetPropertyActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetPropertyActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/properties/${id}/active`);
    return this.service.setActive(id, dto.isActive);
  }

  // Returns a property with its values by ID
  @Get(':id')
  @RequirePermission(ORG_PROPERTIES.view)
  @ApiFindPropertyById()
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<PropertyResponseDto> {
    this.logger.log(`GET /commerce-api/org/properties/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated properties for the data table
  @Get('table')
  @RequirePermission(ORG_PROPERTIES.view)
  @ApiFindForTableProperties()
  getTable(@UserId() userId: string): Promise<PropertyTableResponseDto> {
    this.logger.log('GET /commerce-api/org/properties/table');
    return this.service.findForTable(userId);
  }

  // Returns the newest activities on every property and who did each, as the user's saved context asks
  @Get('activities')
  @RequirePermission(ORG_PROPERTIES.activity.view)
  @ApiFindPropertiesActivities()
  findActivities(
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log('GET /commerce-api/org/properties/activities');
    return this.service.findActivities(query, orgId, userId);
  }

  // Returns the properties activity calendar: the first and last activity, counted by the hour or the day
  @Get('activities/calendar')
  @RequirePermission(ORG_PROPERTIES.activity.view)
  @ApiFindPropertiesActivityCalendar()
  findActivityCalendar(
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log('GET /commerce-api/org/properties/activities/calendar');
    return this.service.findActivityCalendar(query, userId);
  }

  // Returns the newest activities on one property and who did each, as the user's saved context asks
  @Get(':id/activities')
  @RequirePermission(ORG_PROPERTIES.activity.view)
  @ApiFindPropertyActivities()
  findPropertyActivities(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`GET /commerce-api/org/properties/${id}/activities`);
    return this.service.findPropertyActivities(id, query, orgId, userId);
  }

  // Returns one property's activity calendar: the first and last activity, counted by the hour or the day
  @Get(':id/activities/calendar')
  @RequirePermission(ORG_PROPERTIES.activity.view)
  @ApiFindPropertyActivityCalendar()
  findPropertyActivityCalendar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`GET /commerce-api/org/properties/${id}/activities/calendar`);
    return this.service.findPropertyActivityCalendar(id, query, userId);
  }

  // Deletes a property by ID
  @Delete(':id')
  @RequirePermission(ORG_PROPERTIES.delete)
  @ApiDeleteProperty()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/properties/${id}`);
    return this.service.delete(id);
  }
}
