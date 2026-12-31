import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CREATE_UOM_DTOS, type CreateUomDto } from '@commerce/uom/dto/request/create-uom.dto';
import { CreateUomMeasureDto } from '@commerce/uom/dto/request/create-uom-measure.dto';
import { UpdateUomDto } from '@commerce/uom/dto/request/update-uom.dto';
import { UpdateUomMeasureDto } from '@commerce/uom/dto/request/update-uom-measure.dto';
import type { UomMeasureResponseDto } from '@commerce/uom/dto/response/uom-measure-response.dto';
import type { UomResponseDto } from '@commerce/uom/dto/response/uom-response.dto';
import type { UomTableResponseDto } from '@commerce/uom/dto/response/uom-table-response.dto';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Logger, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { DiscriminatedBody } from '@vritti/api-sdk/decorators';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateUom,
  ApiCreateUomMeasure,
  ApiDeleteUom,
  ApiDeleteUomMeasure,
  ApiFindForTableMeasureUnits,
  ApiFindForTablePackingUnits,
  ApiFindUomActivities,
  ApiFindUomActivityCalendar,
  ApiFindUomMeasureByKey,
  ApiListUomMeasures,
  ApiUpdateUom,
  ApiUpdateUomMeasure,
} from './docs/uom-gateway.docs';
import { UomGatewayService } from './services/uom-gateway.service';

@ApiTags('Commerce - Units of Measure')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_UOM.featureCode)
@Controller('org/uom')
export class UomGatewayController {
  private readonly logger = new Logger(UomGatewayController.name);

  constructor(private readonly uomGatewayService: UomGatewayService) {}

  // Adds a unit: one of the standard list, or the organization's own in a measure or among the packing units
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_UOM.add)
  @ApiCreateUom()
  create(@DiscriminatedBody('kind', CREATE_UOM_DTOS) dto: CreateUomDto): Promise<CreateResponseDto<UomResponseDto>> {
    this.logger.log('POST /commerce-api/org/uom');
    return this.uomGatewayService.create(dto);
  }

  // Creates a measure of the organization's own, with its main unit
  @Post('measures')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_UOM.measures.add)
  @ApiCreateUomMeasure()
  createMeasure(@Body() dto: CreateUomMeasureDto): Promise<CreateResponseDto<UomMeasureResponseDto>> {
    this.logger.log('POST /commerce-api/org/uom/measures');
    return this.uomGatewayService.createMeasure(dto);
  }

  // Updates a unit by ID
  @Patch(':id')
  @RequirePermission(ORG_UOM.edit)
  @ApiUpdateUom()
  update(@Param('id') id: string, @Body() dto: UpdateUomDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/uom/${id}`);
    return this.uomGatewayService.update(id, dto);
  }

  // Renames a measure of the organization's own
  @Patch('measures/:id')
  @RequirePermission(ORG_UOM.measures.edit)
  @ApiUpdateUomMeasure()
  updateMeasure(@Param('id') id: string, @Body() dto: UpdateUomMeasureDto): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/uom/measures/${id}`);
    return this.uomGatewayService.updateMeasure(id, dto);
  }

  // Returns a measure by its key
  @Get('measures/:measure')
  @RequirePermission(ORG_UOM.measures.view)
  @ApiFindUomMeasureByKey()
  findMeasureByKey(@Param('measure') measure: string): Promise<UomMeasureResponseDto> {
    this.logger.log(`GET /commerce-api/org/uom/measures/${measure}`);
    return this.uomGatewayService.findMeasureByKey(measure);
  }

  // Returns paginated units of a measure, named by its key, for the data table
  @Get('measures/:measure/units/table')
  @RequirePermission(ORG_UOM.view)
  @ApiFindForTableMeasureUnits()
  getMeasureUnitsTable(@UserId() userId: string, @Param('measure') measure: string): Promise<UomTableResponseDto> {
    this.logger.log(`GET /commerce-api/org/uom/measures/${measure}/units/table`);
    return this.uomGatewayService.findMeasureUnitsForTable(userId, measure);
  }

  // Returns paginated packing units for the data table
  @Get('packing-units/table')
  @RequirePermission(ORG_UOM.view)
  @ApiFindForTablePackingUnits()
  getPackingUnitsTable(@UserId() userId: string): Promise<UomTableResponseDto> {
    this.logger.log('GET /commerce-api/org/uom/packing-units/table');
    return this.uomGatewayService.findPackingUnitsForTable(userId);
  }

  // Returns the standard list's measures and the organization's own, narrowed by a search
  @Get('measures')
  @RequirePermission(ORG_UOM.measures.view)
  @ApiListUomMeasures()
  listMeasures(@Query('search') search?: string): Promise<UomMeasureResponseDto[]> {
    this.logger.log('GET /commerce-api/org/uom/measures');
    return this.uomGatewayService.listMeasures(search);
  }

  // Returns the newest activities on the units and measures and who did each, as the user's saved context asks
  @Get('activities')
  @RequirePermission(ORG_UOM.activity.view)
  @ApiFindUomActivities()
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
  @ApiFindUomActivityCalendar()
  findActivityCalendar(
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log('GET /commerce-api/org/uom/activities/calendar');
    return this.uomGatewayService.findActivityCalendar(query, userId);
  }

  // Removes a unit by ID, of the standard list or the organization's own
  @Delete(':id')
  @RequirePermission(ORG_UOM.delete)
  @ApiDeleteUom()
  delete(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/uom/${id}`);
    return this.uomGatewayService.delete(id);
  }

  // Deletes a measure of the organization's own by ID
  @Delete('measures/:id')
  @RequirePermission(ORG_UOM.measures.delete)
  @ApiDeleteUomMeasure()
  deleteMeasure(@Param('id') id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/uom/measures/${id}`);
    return this.uomGatewayService.deleteMeasure(id);
  }
}
