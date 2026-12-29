import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import {
  CustomsDeclarationDto,
  RecordDutyPaymentDto,
  SetAssessedChargeDto,
  SetDeclaredValueDto,
} from '@commerce/import-consignments/dto/request/customs-declaration.dto';
import {
  AddImportDeliveriesDto,
  CreateImportConsignmentDto,
  SetImportConsignmentStatusDto,
  UpdateImportConsignmentDto,
  UpdateImportLineDto,
} from '@commerce/import-consignments/dto/request/import-consignment.dto';
import { AddImportCostDto, UpdateImportCostDto } from '@commerce/import-consignments/dto/request/import-cost.dto';
import type { CustomsDeclarationResponseDto } from '@commerce/import-consignments/dto/response/customs-declaration-response.dto';
import type {
  ImportConsignmentCountsResponseDto,
  ImportConsignmentLineResponseDto,
  ImportConsignmentResponseDto,
  ImportConsignmentTableResponseDto,
} from '@commerce/import-consignments/dto/response/import-consignment-response.dto';
import type { ImportCostResponseDto } from '@commerce/import-consignments/dto/response/import-cost-response.dto';
import type { ImportWorkingsResponseDto } from '@commerce/import-consignments/dto/response/import-workings-response.dto';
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
import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddDeliveriesImport,
  ApiCreateCostImport,
  ApiCreateDeclaration,
  ApiCreateImport,
  ApiDeleteCostImport,
  ApiDeleteDeclaration,
  ApiDeleteImport,
  ApiFindActivitiesImport,
  ApiFindActivityCalendarImport,
  ApiFindByIdImport,
  ApiFindCostsImport,
  ApiFindCountsImport,
  ApiFindDeclarations,
  ApiFindForTableImport,
  ApiFindLinesImport,
  ApiFindWorkingsImport,
  ApiPostDeclaration,
  ApiRecordDutyPayment,
  ApiRemoveDeliveryImport,
  ApiSetAssessedChargeImport,
  ApiSetDeclaredValueImport,
  ApiSetStatusImport,
  ApiUpdateCostImport,
  ApiUpdateDeclaration,
  ApiUpdateImport,
  ApiUpdateLineImport,
} from './docs/import-consignments-gateway.docs';
import { ImportConsignmentsGatewayService } from './services/import-consignments-gateway.service';

@ApiTags('Commerce - Import Consignments')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_IMPORT_CONSIGNMENTS.featureCode)
@Controller('le/import-consignments')
export class ImportConsignmentsGatewayController {
  private readonly logger = new Logger(ImportConsignmentsGatewayController.name);

  constructor(private readonly service: ImportConsignmentsGatewayService) {}

  // Creates a planned consignment of deliveries coming to one of the legal entity's sites from abroad
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.add)
  @ApiCreateImport()
  create(
    @Body() dto: CreateImportConsignmentDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<{ id: string; consignmentNumber: string }>> {
    this.logger.log('POST /commerce-api/le/import-consignments');
    return this.service.create(dto, orgId);
  }

  // Puts more deliveries on a consignment
  @Post(':id/deliveries')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.edit)
  @ApiAddDeliveriesImport()
  addDeliveries(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddImportDeliveriesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/import-consignments/${id}/deliveries`);
    return this.service.addDeliveries(id, dto);
  }

  // Adds freight, insurance or customs clearance to a consignment
  @Post(':id/costs')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.costs.add)
  @ApiCreateCostImport()
  createCost(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: AddImportCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/import-consignments/${id}/costs`);
    return this.service.createCost(id, dto);
  }

  // Drafts a consignment's customs declaration, or an amendment of the one it was assessed by
  @Post(':id/declarations')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.add)
  @ApiCreateDeclaration()
  createDeclaration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CustomsDeclarationDto,
  ): Promise<CreateResponseDto<{ id: string; declarationNumber: string }>> {
    this.logger.log(`POST /commerce-api/le/import-consignments/${id}/declarations`);
    return this.service.createDeclaration(id, dto);
  }

  // Changes a consignment's delivery terms, transport document, arrival or notes
  @Patch(':id')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.edit)
  @ApiUpdateImport()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateImportConsignmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/import-consignments/${id}`);
    return this.service.update(id, dto);
  }

  // Moves a consignment customs has not cleared along its way
  @Post(':id/status')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.edit)
  @ApiSetStatusImport()
  setStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SetImportConsignmentStatusDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/import-consignments/${id}/status`);
    return this.service.setStatus(id, dto);
  }

  // Corrects a line's commodity code or country of origin
  @Patch(':id/lines/:lineId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.edit)
  @ApiUpdateLineImport()
  updateLine(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('lineId', new ParseUUIDPipe()) lineId: string,
    @Body() dto: UpdateImportLineDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/import-consignments/${id}/lines/${lineId}`);
    return this.service.updateLine(id, lineId, dto);
  }

  // Changes a cost of a consignment
  @Patch(':id/costs/:costId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.costs.edit)
  @ApiUpdateCostImport()
  updateCost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('costId', new ParseUUIDPipe()) costId: string,
    @Body() dto: UpdateImportCostDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/import-consignments/${id}/costs/${costId}`);
    return this.service.updateCost(id, costId, dto);
  }

  // Changes a draft declaration's number, date, rates and who pays
  @Patch(':id/declarations/:declarationId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.edit)
  @ApiUpdateDeclaration()
  updateDeclaration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('declarationId', new ParseUUIDPipe()) declarationId: string,
    @Body() dto: CustomsDeclarationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/import-consignments/${id}/declarations/${declarationId}`);
    return this.service.updateDeclaration(id, declarationId, dto);
  }

  // Sets the customs value of a draft declaration's line
  @Patch(':id/declarations/:declarationId/lines/:lineId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.edit)
  @ApiSetDeclaredValueImport()
  setDeclaredValue(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('declarationId', new ParseUUIDPipe()) declarationId: string,
    @Param('lineId', new ParseUUIDPipe()) lineId: string,
    @Body() dto: SetDeclaredValueDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/import-consignments/${id}/declarations/${declarationId}/lines/${lineId}`);
    return this.service.setDeclaredValue(id, declarationId, lineId, dto);
  }

  // Sets what customs assessed for one charge on a draft declaration's line
  @Patch(':id/declarations/:declarationId/charges/:chargeId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.edit)
  @ApiSetAssessedChargeImport()
  setAssessedCharge(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('declarationId', new ParseUUIDPipe()) declarationId: string,
    @Param('chargeId', new ParseUUIDPipe()) chargeId: string,
    @Body() dto: SetAssessedChargeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `PATCH /commerce-api/le/import-consignments/${id}/declarations/${declarationId}/charges/${chargeId}`,
    );
    return this.service.setAssessedCharge(id, declarationId, chargeId, dto);
  }

  // Posts a draft declaration as what customs assessed
  @Post(':id/declarations/:declarationId/post')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.post)
  @ApiPostDeclaration()
  postDeclaration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('declarationId', new ParseUUIDPipe()) declarationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/import-consignments/${id}/declarations/${declarationId}/post`);
    return this.service.postDeclaration(id, declarationId);
  }

  // Records when we paid customs ourselves
  @Post(':id/declarations/:declarationId/payment')
  @HttpCode(HttpStatus.OK)
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.edit)
  @ApiRecordDutyPayment()
  recordDutyPayment(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('declarationId', new ParseUUIDPipe()) declarationId: string,
    @Body() dto: RecordDutyPaymentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/le/import-consignments/${id}/declarations/${declarationId}/payment`);
    return this.service.recordDutyPayment(id, declarationId, dto);
  }

  // Returns one consignment
  @Get(':id')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.view)
  @ApiFindByIdImport()
  findById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @OrgId() orgId: string,
  ): Promise<ImportConsignmentResponseDto> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns the consignments of the legal entity's sites for the data table
  @Get('table')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.view)
  @ApiFindForTableImport()
  findForTable(@UserId() userId: string, @OrgId() orgId: string): Promise<ImportConsignmentTableResponseDto> {
    this.logger.log('GET /commerce-api/le/import-consignments/table');
    return this.service.findForTable(userId, orgId);
  }

  // Counts the rows of each of a consignment's tabs
  @Get(':id/counts')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.view)
  @ApiFindCountsImport()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<ImportConsignmentCountsResponseDto> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns a consignment's goods
  @Get(':id/lines')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.view)
  @ApiFindLinesImport()
  findLines(@Param('id', new ParseUUIDPipe()) id: string): Promise<ImportConsignmentLineResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}/lines`);
    return this.service.findLines(id);
  }

  // Shows how a consignment's duty and costs work out
  @Get(':id/workings')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.view)
  @ApiFindWorkingsImport()
  findWorkings(@Param('id', new ParseUUIDPipe()) id: string): Promise<ImportWorkingsResponseDto> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}/workings`);
    return this.service.findWorkings(id);
  }

  // Returns a consignment's costs
  @Get(':id/costs')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.costs.view)
  @ApiFindCostsImport()
  findCosts(@Param('id', new ParseUUIDPipe()) id: string): Promise<ImportCostResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}/costs`);
    return this.service.findCosts(id);
  }

  // Returns a consignment's customs declarations with every line and charge
  @Get(':id/declarations')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.view)
  @ApiFindDeclarations()
  findDeclarations(@Param('id', new ParseUUIDPipe()) id: string): Promise<CustomsDeclarationResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}/declarations`);
    return this.service.findDeclarations(id);
  }

  // Returns the newest activities on one consignment and who did each, as the user's saved context asks
  @Get(':id/activities')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.activity.view)
  @ApiFindActivitiesImport()
  findActivities(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}/activities`);
    return this.service.findActivities(id, query, orgId, userId);
  }

  // Returns one consignment's activity calendar: the first and last activity, counted by the hour or the day
  @Get(':id/activities/calendar')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.activity.view)
  @ApiFindActivityCalendarImport()
  findActivityCalendar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`GET /commerce-api/le/import-consignments/${id}/activities/calendar`);
    return this.service.findActivityCalendar(id, query, userId);
  }

  // Deletes a consignment nothing of which was received, assessed or invoiced
  @Delete(':id')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.delete)
  @ApiDeleteImport()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/import-consignments/${id}`);
    return this.service.delete(id);
  }

  // Takes a delivery off a consignment
  @Delete(':id/deliveries/:deliveryId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.edit)
  @ApiRemoveDeliveryImport()
  removeDelivery(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('deliveryId', new ParseUUIDPipe()) deliveryId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/import-consignments/${id}/deliveries/${deliveryId}`);
    return this.service.removeDelivery(id, deliveryId);
  }

  // Takes a cost off a consignment
  @Delete(':id/costs/:costId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.costs.delete)
  @ApiDeleteCostImport()
  deleteCost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('costId', new ParseUUIDPipe()) costId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/import-consignments/${id}/costs/${costId}`);
    return this.service.deleteCost(id, costId);
  }

  // Deletes a draft declaration
  @Delete(':id/declarations/:declarationId')
  @RequirePermission(LE_IMPORT_CONSIGNMENTS.declarations.delete)
  @ApiDeleteDeclaration()
  deleteDeclaration(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('declarationId', new ParseUUIDPipe()) declarationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/import-consignments/${id}/declarations/${declarationId}`);
    return this.service.deleteDeclaration(id, declarationId);
  }
}
