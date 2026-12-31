import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { CreateImportChargeDto, UpdateImportChargeDto } from '@commerce/import-rules/dto/request/import-charge.dto';
import { CreateImportTariffDto, UpdateImportTariffDto } from '@commerce/import-rules/dto/request/import-tariff.dto';
import {
  CreateImportValueRuleDto,
  UpdateImportValueRuleDto,
} from '@commerce/import-rules/dto/request/import-value-rule.dto';
import type {
  ImportChargeTableResponseDto,
  ImportTariffTableResponseDto,
  ImportValueRuleTableResponseDto,
} from '@commerce/import-rules/dto/response/import-rule-response.dto';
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
import { ORG_IMPORT_RULES } from '@vritti/commerce-permissions/import-rules';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateImportCharge,
  ApiCreateImportTariff,
  ApiCreateImportValueRule,
  ApiDeleteImportCharge,
  ApiDeleteImportTariff,
  ApiDeleteImportValueRule,
  ApiFindImportChargesTable,
  ApiFindImportRulesActivities,
  ApiFindImportRulesActivityCalendar,
  ApiFindImportTariffsTable,
  ApiFindImportValueRulesTable,
  ApiUpdateImportCharge,
  ApiUpdateImportTariff,
  ApiUpdateImportValueRule,
} from './docs/import-rules-gateway.docs';
import { ImportRulesGatewayService } from './services/import-rules-gateway.service';

@ApiTags('Commerce - Import Rules')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_IMPORT_RULES.featureCode)
@Controller('org/import-rules')
export class ImportRulesGatewayController {
  private readonly logger = new Logger(ImportRulesGatewayController.name);

  constructor(private readonly service: ImportRulesGatewayService) {}

  // Adds a duty, import tax or fee a country charges on imports
  @Post('charges')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_IMPORT_RULES.charges.add)
  @ApiCreateImportCharge()
  createCharge(@Body() dto: CreateImportChargeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log('POST /commerce-api/org/import-rules/charges');
    return this.service.createCharge(dto);
  }

  // Adds what a charge comes to for some goods from a day on
  @Post('tariffs')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_IMPORT_RULES.tariffs.add)
  @ApiCreateImportTariff()
  createTariff(@Body() dto: CreateImportTariffDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log('POST /commerce-api/org/import-rules/tariffs');
    return this.service.createTariff(dto);
  }

  // Sets what a country counts in the value it charges import duty on
  @Post('value-rules')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_IMPORT_RULES.customsValue.add)
  @ApiCreateImportValueRule()
  createValueRule(@Body() dto: CreateImportValueRuleDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log('POST /commerce-api/org/import-rules/value-rules');
    return this.service.createValueRule(dto);
  }

  // Changes how an import charge is worked out
  @Patch('charges/:id')
  @RequirePermission(ORG_IMPORT_RULES.charges.edit)
  @ApiUpdateImportCharge()
  updateCharge(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateImportChargeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/import-rules/charges/${id}`);
    return this.service.updateCharge(id, dto);
  }

  // Changes a tariff's goods, rate or dates
  @Patch('tariffs/:id')
  @RequirePermission(ORG_IMPORT_RULES.tariffs.edit)
  @ApiUpdateImportTariff()
  updateTariff(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateImportTariffDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/import-rules/tariffs/${id}`);
    return this.service.updateTariff(id, dto);
  }

  // Changes what a country counts in the value it charges import duty on
  @Patch('value-rules/:id')
  @RequirePermission(ORG_IMPORT_RULES.customsValue.edit)
  @ApiUpdateImportValueRule()
  updateValueRule(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateImportValueRuleDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/import-rules/value-rules/${id}`);
    return this.service.updateValueRule(id, dto);
  }

  // Returns import charges for the data table
  @Get('charges/table')
  @RequirePermission(ORG_IMPORT_RULES.view)
  @ApiFindImportChargesTable()
  findChargesTable(@UserId() userId: string): Promise<ImportChargeTableResponseDto> {
    this.logger.log('GET /commerce-api/org/import-rules/charges/table');
    return this.service.findChargesTable(userId);
  }

  // Returns tariffs for the data table
  @Get('tariffs/table')
  @RequirePermission(ORG_IMPORT_RULES.tariffs.view)
  @ApiFindImportTariffsTable()
  findTariffsTable(@UserId() userId: string): Promise<ImportTariffTableResponseDto> {
    this.logger.log('GET /commerce-api/org/import-rules/tariffs/table');
    return this.service.findTariffsTable(userId);
  }

  // Returns the countries' customs value rules for the data table
  @Get('value-rules/table')
  @RequirePermission(ORG_IMPORT_RULES.customsValue.view)
  @ApiFindImportValueRulesTable()
  findValueRulesTable(@UserId() userId: string): Promise<ImportValueRuleTableResponseDto> {
    this.logger.log('GET /commerce-api/org/import-rules/value-rules/table');
    return this.service.findValueRulesTable(userId);
  }

  // Returns the newest activities on every import rule and who did each, as the user's saved context asks
  @Get('activities')
  @RequirePermission(ORG_IMPORT_RULES.activity.view)
  @ApiFindImportRulesActivities()
  findActivities(
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log('GET /commerce-api/org/import-rules/activities');
    return this.service.findActivities(query, orgId, userId);
  }

  // Returns the import rules activity calendar: the first and last activity, counted by the hour or the day
  @Get('activities/calendar')
  @RequirePermission(ORG_IMPORT_RULES.activity.view)
  @ApiFindImportRulesActivityCalendar()
  findActivityCalendar(
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log('GET /commerce-api/org/import-rules/activities/calendar');
    return this.service.findActivityCalendar(query, userId);
  }

  // Deletes an import charge with its tariffs
  @Delete('charges/:id')
  @RequirePermission(ORG_IMPORT_RULES.charges.delete)
  @ApiDeleteImportCharge()
  deleteCharge(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/import-rules/charges/${id}`);
    return this.service.deleteCharge(id);
  }

  // Deletes a tariff
  @Delete('tariffs/:id')
  @RequirePermission(ORG_IMPORT_RULES.tariffs.delete)
  @ApiDeleteImportTariff()
  deleteTariff(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/import-rules/tariffs/${id}`);
    return this.service.deleteTariff(id);
  }

  // Deletes a country's customs value rule
  @Delete('value-rules/:id')
  @RequirePermission(ORG_IMPORT_RULES.customsValue.delete)
  @ApiDeleteImportValueRule()
  deleteValueRule(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/import-rules/value-rules/${id}`);
    return this.service.deleteValueRule(id);
  }
}
