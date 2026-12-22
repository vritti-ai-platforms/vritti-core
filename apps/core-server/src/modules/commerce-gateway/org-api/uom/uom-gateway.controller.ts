import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CreateUomDto } from '@commerce/uom/dto/request/create-uom.dto';
import { CreateUomDimensionDto } from '@commerce/uom/dto/request/create-uom-dimension.dto';
import { UomDimensionsQueryDto } from '@commerce/uom/dto/request/uom-dimensions-query.dto';
import { UpdateUomDto } from '@commerce/uom/dto/request/update-uom.dto';
import { UpdateUomDimensionDto } from '@commerce/uom/dto/request/update-uom-dimension.dto';
import type { UomDimensionCountResponseDto } from '@commerce/uom/dto/response/uom-dimension-count-response.dto';
import type { UomDimensionResponseDto } from '@commerce/uom/dto/response/uom-dimension-response.dto';
import type { UomResponseDto } from '@commerce/uom/dto/response/uom-response.dto';
import type { UomTableResponseDto } from '@commerce/uom/dto/response/uom-table-response.dto';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import { UomGatewayService } from './services/uom-gateway.service';

@ApiTags('Commerce - Units of Measure')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_UOM.featureCode)
@Controller('org/uom')
export class UomGatewayController {
  private readonly logger = new Logger(UomGatewayController.name);

  constructor(private readonly uomGatewayService: UomGatewayService) {}

  // Creates a new UOM
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_UOM.add)
  async create(@Body() dto: CreateUomDto): Promise<CreateResponseDto<UomResponseDto>> {
    this.logger.log('POST /commerce-api/org/uom');
    return this.uomGatewayService.create(dto);
  }

  // Creates a new dimension
  @Post('dimensions')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_UOM.dim.add)
  createDimension(@Body() dto: CreateUomDimensionDto): Promise<CreateResponseDto<UomDimensionResponseDto>> {
    this.logger.log('POST /commerce-api/org/uom/dimensions');
    return this.uomGatewayService.createDimension(dto);
  }

  // Updates a UOM by ID
  @Patch(':id')
  @RequirePermission(ORG_UOM.edit)
  update(@Param('id') id: string, @Body() dto: UpdateUomDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/uom/${id}`);
    return this.uomGatewayService.update(id, dto);
  }

  // Updates a dimension by ID
  @Patch('dimensions/:id')
  @RequirePermission(ORG_UOM.dim.edit)
  updateDimension(@Param('id') id: string, @Body() dto: UpdateUomDimensionDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/uom/dimensions/${id}`);
    return this.uomGatewayService.updateDimension(id, dto);
  }

  // Returns a dimension by ID
  @Get('dimensions/:id')
  @RequirePermission(ORG_UOM.dim.view)
  findDimensionById(@Param('id') id: string): Promise<UomDimensionResponseDto> {
    this.logger.log(`GET /commerce-api/org/uom/dimensions/${id}`);
    return this.uomGatewayService.findDimensionById(id);
  }

  // Returns paginated UOMs for the data table, scoped to a dimension
  @Get('dimension/:dimensionId/table')
  @RequirePermission(ORG_UOM.view)
  findForTable(@Param('dimensionId') dimensionId: string, @UserId() userId: string): Promise<UomTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/uom/dimension/${dimensionId}/table`);
    return this.uomGatewayService.findForTable(userId, dimensionId);
  }

  // Returns dimensions, optionally filtered by search
  @Get('dimensions')
  @RequirePermission(ORG_UOM.dim.view)
  listDimensions(@Query() query: UomDimensionsQueryDto): Promise<UomDimensionResponseDto[]> {
    this.logger.log('GET /commerce-api/org/uom/dimensions');
    return this.uomGatewayService.listDimensions(query.search);
  }

  // Returns total UOM dimension count
  @Get('dimensions/count')
  countDimensions(): Promise<UomDimensionCountResponseDto> {
    this.logger.log('GET /commerce-api/org/uom/dimensions/count');
    return this.uomGatewayService.countDimensions();
  }

  // Returns the newest activities on the units and dimensions and who did each, as the user's saved context asks
  @Get('activities')
  @RequirePermission(ORG_UOM.activity.view)
  @ApiOperation({
    summary: 'Get the units of measure activity',
    description:
      "Returns the newest activities on every unit and dimension and who did each, as the user's saved context asks (context state, slug commerce-org-uom-activity): the newest 50 before the point the feed jumped to (a createdAt lt condition; none means now), or with lastId and limit the next older ones. Each activity names its record as it was then, so a deleted unit's activity still reads.",
  })
  @ApiResponse({ status: 200, description: 'Activity retrieved.', type: ActivityPageResponseDto })
  findActivities(
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log('GET /commerce-api/org/uom/activities');
    return this.uomGatewayService.findActivities(query, orgId, userId);
  }

  // Returns the units of measure activity calendar: the first and last activity, counted by the hour or the day
  @Get('activities/calendar')
  @RequirePermission(ORG_UOM.activity.view)
  @ApiOperation({
    summary: 'Get the units of measure activity calendar',
    description:
      'Returns the first and last activity in the saved filters and the activities counted on the clock of the time zone asked for: by the hour when the history spans under 3 days (HOURS), by the day up to 40 days (DAYS), otherwise by the day over one year (YEAR: the year asked for, else the last activity’s). Only hours or days holding activity are listed; view is NONE while there is none.',
  })
  @ApiResponse({ status: 200, description: 'Calendar retrieved.', type: ActivityCalendarResponseDto })
  findActivityCalendar(
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log('GET /commerce-api/org/uom/activities/calendar');
    return this.uomGatewayService.findActivityCalendar(query, userId);
  }

  // Deletes a UOM by ID
  @Delete(':id')
  @RequirePermission(ORG_UOM.delete)
  delete(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/uom/${id}`);
    return this.uomGatewayService.delete(id);
  }

  // Deletes a dimension by ID
  @Delete('dimensions/:id')
  @RequirePermission(ORG_UOM.dim.delete)
  deleteDimension(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/uom/dimensions/${id}`);
    return this.uomGatewayService.deleteDimension(id);
  }
}
