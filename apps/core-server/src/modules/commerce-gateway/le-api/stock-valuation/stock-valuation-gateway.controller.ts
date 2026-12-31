import {
  CreateValuationRunDto,
  UpdateValuationSettingsDto,
} from '@commerce/stock-valuation/dto/request/stock-valuation.dto';
import type {
  ValuationRunCreateResponseDto,
  ValuationRunItemTableResponseDto,
  ValuationRunResponseDto,
  ValuationRunTableResponseDto,
  ValuationSettingsResponseDto,
} from '@commerce/stock-valuation/dto/response/stock-valuation-response.dto';
import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LE_STOCK_VALUATION } from '@vritti/commerce-permissions/stock-valuation';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateValuationRun,
  ApiFindByIdValuationRun,
  ApiFindValuationSettings,
  ApiGetTableValuationRun,
  ApiGetTableValuationRunItem,
  ApiUpdateValuationSettings,
} from './docs/stock-valuation-gateway.docs';
import { LeStockValuationGatewayService } from './services/stock-valuation-gateway.service';

@ApiTags('Commerce - Legal Entity Stock Valuation')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_STOCK_VALUATION.featureCode)
@Controller('le/stock-valuation')
export class LeStockValuationGatewayController {
  private readonly logger = new Logger(LeStockValuationGatewayController.name);

  constructor(private readonly service: LeStockValuationGatewayService) {}

  // Value a site's stock on hand
  @Post('runs')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_STOCK_VALUATION.runs.add)
  @ApiCreateValuationRun()
  createRun(@Body() dto: CreateValuationRunDto): Promise<CreateResponseDto<ValuationRunCreateResponseDto>> {
    this.logger.log('POST /commerce-api/le/stock-valuation/runs');
    return this.service.createRun(dto);
  }

  // Change how the legal entity values its stock
  @Patch('settings')
  @RequirePermission(LE_STOCK_VALUATION.settings.edit)
  @ApiUpdateValuationSettings()
  updateSettings(@Body() dto: UpdateValuationSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log('PATCH /commerce-api/le/stock-valuation/settings');
    return this.service.updateSettings(dto);
  }

  // Valuation runs table
  @Get('runs/table')
  @RequirePermission(LE_STOCK_VALUATION.view)
  @ApiGetTableValuationRun()
  getRunsTable(@OrgId() orgId: string, @UserId() userId: string): Promise<ValuationRunTableResponseDto> {
    this.logger.log('GET /commerce-api/le/stock-valuation/runs/table');
    return this.service.findRunsForTable(orgId, userId);
  }

  // Get a valuation run
  @Get('runs/:id')
  @RequirePermission(LE_STOCK_VALUATION.view)
  @ApiFindByIdValuationRun()
  findRun(@OrgId() orgId: string, @Param('id', new ParseUUIDPipe()) id: string): Promise<ValuationRunResponseDto> {
    this.logger.log(`GET /commerce-api/le/stock-valuation/runs/${id}`);
    return this.service.findRun(orgId, id);
  }

  // What a valuation run valued
  @Get('runs/:id/items/table')
  @RequirePermission(LE_STOCK_VALUATION.view)
  @ApiGetTableValuationRunItem()
  getRunItemsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<ValuationRunItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/le/stock-valuation/runs/${id}/items/table`);
    return this.service.findRunItemsForTable(id, userId);
  }

  // Get how the legal entity values its stock
  @Get('settings')
  @RequirePermission(LE_STOCK_VALUATION.view)
  @ApiFindValuationSettings()
  findSettings(): Promise<ValuationSettingsResponseDto> {
    this.logger.log('GET /commerce-api/le/stock-valuation/settings');
    return this.service.findSettings();
  }
}
