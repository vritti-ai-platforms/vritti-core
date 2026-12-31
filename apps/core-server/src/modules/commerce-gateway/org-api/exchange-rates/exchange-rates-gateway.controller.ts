import {
  CreateExchangeRateDto,
  CreateExchangeRateTypeDto,
  UpdateExchangeRateDto,
  UpdateExchangeRateSettingsDto,
  UpdateExchangeRateTypeDto,
} from '@commerce/exchange-rates/dto/request/exchange-rate.dto';
import type {
  ExchangeRateSettingsResponseDto,
  ExchangeRateTableResponseDto,
  ExchangeRateTypeTableResponseDto,
} from '@commerce/exchange-rates/dto/response/exchange-rate-response.dto';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ORG_EXCHANGE_RATES } from '@vritti/commerce-permissions/exchange-rates';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import {
  ApiCreateExchangeRate,
  ApiCreateExchangeRateType,
  ApiDeleteExchangeRate,
  ApiDeleteExchangeRateType,
  ApiFindExchangeRateSettings,
  ApiFindExchangeRatesTable,
  ApiFindExchangeRateTypesTable,
  ApiUpdateExchangeRate,
  ApiUpdateExchangeRateSettings,
  ApiUpdateExchangeRateType,
} from './docs/exchange-rates-gateway.docs';
import { ExchangeRatesGatewayService } from './services/exchange-rates-gateway.service';

@ApiTags('Commerce - Exchange Rates')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(ORG_EXCHANGE_RATES.featureCode)
@Controller('org/exchange-rates')
export class ExchangeRatesGatewayController {
  private readonly logger = new Logger(ExchangeRatesGatewayController.name);

  constructor(private readonly service: ExchangeRatesGatewayService) {}

  // Adds an exchange rate of a type from a day on
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_EXCHANGE_RATES.add)
  @ApiCreateExchangeRate()
  create(@Body() dto: CreateExchangeRateDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log('POST /commerce-api/org/exchange-rates');
    return this.service.create(dto);
  }

  // Creates a rate type
  @Post('types')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(ORG_EXCHANGE_RATES.types.add)
  @ApiCreateExchangeRateType()
  createType(@Body() dto: CreateExchangeRateTypeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log('POST /commerce-api/org/exchange-rates/types');
    return this.service.createType(dto);
  }

  // Corrects what an exchange rate says
  @Patch(':id')
  @RequirePermission(ORG_EXCHANGE_RATES.edit)
  @ApiUpdateExchangeRate()
  update(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateExchangeRateDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/exchange-rates/${id}`);
    return this.service.update(id, dto);
  }

  // Renames a rate type and changes how its rates are read
  @Patch('types/:id')
  @RequirePermission(ORG_EXCHANGE_RATES.types.edit)
  @ApiUpdateExchangeRateType()
  updateType(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateExchangeRateTypeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/org/exchange-rates/types/${id}`);
    return this.service.updateType(id, dto);
  }

  // Sets the rate type each kind of document converts at
  @Put('settings')
  @RequirePermission(ORG_EXCHANGE_RATES.documents.edit)
  @ApiUpdateExchangeRateSettings()
  updateSettings(@Body() dto: UpdateExchangeRateSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log('PUT /commerce-api/org/exchange-rates/settings');
    return this.service.updateSettings(dto);
  }

  // Returns exchange rates for the data table
  @Get('table')
  @RequirePermission(ORG_EXCHANGE_RATES.view)
  @ApiFindExchangeRatesTable()
  getTable(@UserId() userId: string): Promise<ExchangeRateTableResponseDto> {
    this.logger.log('GET /commerce-api/org/exchange-rates/table');
    return this.service.findForTable(userId);
  }

  // Returns rate types for the data table
  @Get('types/table')
  @RequirePermission(ORG_EXCHANGE_RATES.types.view)
  @ApiFindExchangeRateTypesTable()
  getTypesTable(@UserId() userId: string): Promise<ExchangeRateTypeTableResponseDto> {
    this.logger.log('GET /commerce-api/org/exchange-rates/types/table');
    return this.service.findTypesForTable(userId);
  }

  // Returns the rate type each kind of document converts at
  @Get('settings')
  @RequirePermission(ORG_EXCHANGE_RATES.documents.view)
  @ApiFindExchangeRateSettings()
  findSettings(): Promise<ExchangeRateSettingsResponseDto | null> {
    this.logger.log('GET /commerce-api/org/exchange-rates/settings');
    return this.service.findSettings();
  }

  // Deletes an exchange rate
  @Delete(':id')
  @RequirePermission(ORG_EXCHANGE_RATES.delete)
  @ApiDeleteExchangeRate()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/exchange-rates/${id}`);
    return this.service.delete(id);
  }

  // Deletes a rate type
  @Delete('types/:id')
  @RequirePermission(ORG_EXCHANGE_RATES.types.delete)
  @ApiDeleteExchangeRateType()
  deleteType(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/org/exchange-rates/types/${id}`);
    return this.service.deleteType(id);
  }
}
