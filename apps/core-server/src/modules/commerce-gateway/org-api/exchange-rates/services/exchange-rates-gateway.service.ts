import type {
  CreateExchangeRateDto,
  CreateExchangeRateTypeDto,
  UpdateExchangeRateDto,
  UpdateExchangeRateSettingsDto,
  UpdateExchangeRateTypeDto,
} from '@commerce/exchange-rates/dto/request/exchange-rate.dto';
import type {
  ExchangeRateResponseDto,
  ExchangeRateSettingsResponseDto,
  ExchangeRateTableResponseDto,
  ExchangeRateTypeResponseDto,
  ExchangeRateTypeTableResponseDto,
} from '@commerce/exchange-rates/dto/response/exchange-rate-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class ExchangeRatesGatewayService {
  private readonly logger = new Logger(ExchangeRatesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Adds an exchange rate of a type from a day on
  create(dto: CreateExchangeRateDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`org.exchangeRates.create — ${dto.fromCurrencyCode}/${dto.toCurrencyCode} from ${dto.validFrom}`);
    return this.nats.send('commerce', 'org.exchangeRates.create', dto);
  }

  // Creates a rate type
  createType(dto: CreateExchangeRateTypeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`org.exchangeRates.types.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.exchangeRates.types.create', dto);
  }

  // Corrects what an exchange rate says
  update(id: string, dto: UpdateExchangeRateDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.update — id: ${id}`);
    return this.nats.send('commerce', 'org.exchangeRates.update', { id, ...dto });
  }

  // Renames a rate type and changes how its rates are read
  updateType(id: string, dto: UpdateExchangeRateTypeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.types.update — id: ${id}`);
    return this.nats.send('commerce', 'org.exchangeRates.types.update', { id, ...dto });
  }

  // Sets the rate type each kind of document converts at
  updateSettings(dto: UpdateExchangeRateSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log('org.exchangeRates.settings.update');
    return this.nats.send('commerce', 'org.exchangeRates.settings.update', dto);
  }

  // Exchange rates for the data table, with server-stored table state
  async findForTable(userId: string): Promise<ExchangeRateTableResponseDto> {
    this.logger.log('org.exchangeRates.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-exchange-rates');
    const { result, count } = await this.nats.send<{ result: ExchangeRateResponseDto[]; count: number }>(
      'commerce',
      'org.exchangeRates.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Rate types for the data table, with server-stored table state
  async findTypesForTable(userId: string): Promise<ExchangeRateTypeTableResponseDto> {
    this.logger.log('org.exchangeRates.types.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-exchange-rate-types');
    const { result, count } = await this.nats.send<{ result: ExchangeRateTypeResponseDto[]; count: number }>(
      'commerce',
      'org.exchangeRates.types.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // The rate type each kind of document converts at; nothing until the organization has a rate type
  findSettings(): Promise<ExchangeRateSettingsResponseDto | null> {
    this.logger.log('org.exchangeRates.settings.find');
    return this.nats.send('commerce', 'org.exchangeRates.settings.find', {});
  }

  // Deletes an exchange rate
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.exchangeRates.delete', { id });
  }

  // Deletes a rate type
  deleteType(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.types.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.exchangeRates.types.delete', { id });
  }
}
