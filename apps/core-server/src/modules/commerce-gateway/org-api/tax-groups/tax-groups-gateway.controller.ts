import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CreateTaxClassGroupDto } from '@commerce/tax-groups/dto/request/create-tax-class-group.dto';
import { CreateTaxGroupDto } from '@commerce/tax-groups/dto/request/create-tax-group.dto';
import { CreateTaxGroupRateDto } from '@commerce/tax-groups/dto/request/create-tax-group-rate.dto';
import { SetTaxGroupActiveDto } from '@commerce/tax-groups/dto/request/set-tax-group-active.dto';
import { TaxGroupRateTableQueryDto } from '@commerce/tax-groups/dto/request/tax-group-rate-table-query.dto';
import { UpdateTaxClassGroupDto } from '@commerce/tax-groups/dto/request/update-tax-class-group.dto';
import { UpdateTaxGroupDto } from '@commerce/tax-groups/dto/request/update-tax-group.dto';
import { UpdateTaxGroupRateDto } from '@commerce/tax-groups/dto/request/update-tax-group-rate.dto';
import type { TaxClassGroupResponseDto } from '@commerce/tax-groups/dto/response/tax-class-group-response.dto';
import type { TaxClassGroupTableResponseDto } from '@commerce/tax-groups/dto/response/tax-class-group-table-response.dto';
import type { TaxGroupCountsResponseDto } from '@commerce/tax-groups/dto/response/tax-group-counts-response.dto';
import type { TaxGroupRateResponseDto } from '@commerce/tax-groups/dto/response/tax-group-rate-response.dto';
import type { TaxGroupRateTableResponseDto } from '@commerce/tax-groups/dto/response/tax-group-rate-table-response.dto';
import type { TaxGroupResponseDto } from '@commerce/tax-groups/dto/response/tax-group-response.dto';
import type { TaxGroupTableResponseDto } from '@commerce/tax-groups/dto/response/tax-group-table-response.dto';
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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_TAX_GROUPS } from '@vritti/commerce-permissions/tax-groups';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateTaxGroup,
  ApiCreateTaxGroupClass,
  ApiCreateTaxGroupRate,
  ApiDeleteTaxGroup,
  ApiDeleteTaxGroupClass,
  ApiDeleteTaxGroupRate,
  ApiFindForTableTaxGroupClasses,
  ApiFindForTableTaxGroupRates,
  ApiFindForTableTaxGroups,
  ApiFindTaxGroupActivities,
  ApiFindTaxGroupActivityCalendar,
  ApiFindTaxGroupCounts,
  ApiFindTaxGroupsActivities,
  ApiFindTaxGroupsActivityCalendar,
  ApiGetTaxGroup,
  ApiSetTaxGroupActive,
  ApiUpdateTaxGroup,
  ApiUpdateTaxGroupClass,
  ApiUpdateTaxGroupRate,
} from './docs/tax-groups-gateway.docs';
import { TaxGroupsGatewayService } from './services/tax-groups-gateway.service';

@ApiTags('Commerce - Tax Groups')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_TAX_GROUPS.featureCode)
@Controller('org/tax-groups')
export class TaxGroupsGatewayController {
  private readonly logger = new Logger(TaxGroupsGatewayController.name);

  constructor(private readonly service: TaxGroupsGatewayService) {}

  // Creates a tax group for one country
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_TAX_GROUPS.add)
  @ApiCreateTaxGroup()
  create(@Body() dto: CreateTaxGroupDto): Promise<CreateResponseDto<TaxGroupResponseDto>> {
    this.logger.log('POST /commerce-api/org/tax-groups');
    return this.service.create(dto);
  }

  // Adds a dated rate to a group
  @Post(':id/rates')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_TAX_GROUPS.rates.add)
  @ApiCreateTaxGroupRate()
  createRate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateTaxGroupRateDto,
  ): Promise<CreateResponseDto<TaxGroupRateResponseDto>> {
    this.logger.log(`POST /commerce-api/org/tax-groups/${id}/rates`);
    return this.service.createRate(id, dto);
  }

  // Maps a tax class to a group in the group's country
  @Post(':id/classes')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_TAX_GROUPS.classes.add)
  @ApiCreateTaxGroupClass()
  createClass(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateTaxClassGroupDto,
  ): Promise<CreateResponseDto<TaxClassGroupResponseDto>> {
    this.logger.log(`POST /commerce-api/org/tax-groups/${id}/classes`);
    return this.service.createClass(id, dto);
  }

  // Updates a tax group by ID; its country is fixed
  @Patch(':id')
  @RequirePermission(ORG_TAX_GROUPS.edit)
  @ApiUpdateTaxGroup()
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateTaxGroupDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/tax-groups/${id}`);
    return this.service.update(id, dto);
  }

  // Updates a rate of a group
  @Patch(':id/rates/:rateId')
  @RequirePermission(ORG_TAX_GROUPS.rates.edit)
  @ApiUpdateTaxGroupRate()
  updateRate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('rateId', new ParseUUIDPipe()) rateId: string,
    @Body() dto: UpdateTaxGroupRateDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/tax-groups/${id}/rates/${rateId}`);
    return this.service.updateRate(id, rateId, dto);
  }

  // Updates a class mapping of a group
  @Patch(':id/classes/:mappingId')
  @RequirePermission(ORG_TAX_GROUPS.classes.edit)
  @ApiUpdateTaxGroupClass()
  updateClass(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('mappingId', new ParseUUIDPipe()) mappingId: string,
    @Body() dto: UpdateTaxClassGroupDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/tax-groups/${id}/classes/${mappingId}`);
    return this.service.updateClass(id, mappingId, dto);
  }

  // Activates or deactivates a tax group; it stays active while a class mapping in force or still to come names it
  @Patch(':id/active')
  @RequirePermission(ORG_TAX_GROUPS.toggle)
  @ApiSetTaxGroupActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetTaxGroupActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/tax-groups/${id}/active`);
    return this.service.setActive(id, dto.isActive);
  }

  // Returns a tax group by ID
  @Get(':id')
  @RequirePermission(ORG_TAX_GROUPS.view)
  @ApiGetTaxGroup()
  findById(@Param('id', new ParseUUIDPipe()) id: string): Promise<TaxGroupResponseDto> {
    this.logger.log(`GET /commerce-api/org/tax-groups/${id}`);
    return this.service.findById(id);
  }

  // Returns paginated tax groups for the data table, narrowed to the country in the saved table context
  @Get('table')
  @RequirePermission(ORG_TAX_GROUPS.view)
  @ApiFindForTableTaxGroups()
  findForTable(@UserId() userId: string): Promise<TaxGroupTableResponseDto> {
    this.logger.log('GET /commerce-api/org/tax-groups/table');
    return this.service.findForTable(userId);
  }

  // Returns a group's paginated rates for the data table, optionally only those charged in a state on a day
  @Get(':id/rates/table')
  @RequirePermission(ORG_TAX_GROUPS.rates.view)
  @ApiFindForTableTaxGroupRates()
  findRatesForTable(
    @UserId() userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: TaxGroupRateTableQueryDto,
  ): Promise<TaxGroupRateTableResponseDto> {
    this.logger.log(
      `GET /commerce-api/org/tax-groups/${id}/rates/table?jurisdiction=${query.jurisdiction ?? ''}&asOf=${query.asOf ?? ''}`,
    );
    return this.service.findRatesForTable(userId, id, query);
  }

  // Returns a group's paginated class mappings for the data table
  @Get(':id/classes/table')
  @RequirePermission(ORG_TAX_GROUPS.classes.view)
  @ApiFindForTableTaxGroupClasses()
  findClassesForTable(
    @UserId() userId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<TaxClassGroupTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/tax-groups/${id}/classes/table`);
    return this.service.findClassesForTable(userId, id);
  }

  // Counts a tax group's rates and class mappings, one per tab of its detail page
  @Get(':id/counts')
  @RequirePermission(ORG_TAX_GROUPS.view)
  @ApiFindTaxGroupCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<TaxGroupCountsResponseDto> {
    this.logger.log(`GET /commerce-api/org/tax-groups/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns the newest activities on every tax group and who did each, as the user's saved context asks
  @Get('activities')
  @RequirePermission(ORG_TAX_GROUPS.activity.view)
  @ApiFindTaxGroupsActivities()
  findActivities(
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log('GET /commerce-api/org/tax-groups/activities');
    return this.service.findActivities(query, orgId, userId);
  }

  // Returns the tax groups activity calendar: the first and last activity, counted by the hour or the day
  @Get('activities/calendar')
  @RequirePermission(ORG_TAX_GROUPS.activity.view)
  @ApiFindTaxGroupsActivityCalendar()
  findActivityCalendar(
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log('GET /commerce-api/org/tax-groups/activities/calendar');
    return this.service.findActivityCalendar(query, userId);
  }

  // Returns a page of what was done to a tax group and by whom, the newest first
  @Get(':id/activities')
  @RequirePermission(ORG_TAX_GROUPS.activity.view)
  @ApiFindTaxGroupActivities()
  findGroupActivities(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`GET /commerce-api/org/tax-groups/${id}/activities`);
    return this.service.findGroupActivities(id, query, orgId, userId);
  }

  // Returns a tax group's activity calendar: its first and last activity, counted by the hour or the day
  @Get(':id/activities/calendar')
  @RequirePermission(ORG_TAX_GROUPS.activity.view)
  @ApiFindTaxGroupActivityCalendar()
  findGroupActivityCalendar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`GET /commerce-api/org/tax-groups/${id}/activities/calendar`);
    return this.service.findGroupActivityCalendar(id, query, userId);
  }

  // Deletes a tax group and its rates unless tax classes are mapped to it
  @Delete(':id')
  @RequirePermission(ORG_TAX_GROUPS.delete)
  @ApiDeleteTaxGroup()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/tax-groups/${id}`);
    return this.service.delete(id);
  }

  // Removes a rate from a group
  @Delete(':id/rates/:rateId')
  @RequirePermission(ORG_TAX_GROUPS.rates.delete)
  @ApiDeleteTaxGroupRate()
  deleteRate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('rateId', new ParseUUIDPipe()) rateId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/tax-groups/${id}/rates/${rateId}`);
    return this.service.deleteRate(id, rateId);
  }

  // Removes a class mapping from a group
  @Delete(':id/classes/:mappingId')
  @RequirePermission(ORG_TAX_GROUPS.classes.delete)
  @ApiDeleteTaxGroupClass()
  deleteClass(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('mappingId', new ParseUUIDPipe()) mappingId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/tax-groups/${id}/classes/${mappingId}`);
    return this.service.deleteClass(id, mappingId);
  }
}
