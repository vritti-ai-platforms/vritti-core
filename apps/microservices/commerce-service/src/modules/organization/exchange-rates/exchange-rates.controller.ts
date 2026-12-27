import type {
  ExchangeRateDto,
  ExchangeRateSettingsDto,
  ExchangeRateTypeDto,
} from '@domain/exchange-rates/dto/entity/exchange-rate.dto';
import {
  CreateExchangeRateDto,
  UpdateExchangeRateDto,
  UpdateExchangeRateSettingsDto,
} from '@domain/exchange-rates/dto/request/exchange-rate.dto';
import {
  CreateExchangeRateTypeDto,
  UpdateExchangeRateTypeDto,
} from '@domain/exchange-rates/dto/request/exchange-rate-type.dto';
import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';

@Controller()
export class OrgExchangeRatesController {
  private readonly logger = new Logger(OrgExchangeRatesController.name);

  constructor(
    private readonly service: ExchangeRatesDomainService,
    private readonly database: PrimaryDatabaseService,
  ) {}

  // Adds an exchange rate of a type from a day on
  @MessagePattern({ cmd: 'org.exchangeRates.create' })
  create(@Payload() dto: CreateExchangeRateDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(
      `org.exchangeRates.create — ${dto.fromCurrencyCode}/${dto.toCurrencyCode} from ${dto.validFrom}, type: ${dto.rateTypeId}`,
    );
    return this.service.createRate(dto);
  }

  // Creates a rate type
  @MessagePattern({ cmd: 'org.exchangeRates.types.create' })
  createType(@Payload() dto: CreateExchangeRateTypeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`org.exchangeRates.types.create — code: ${dto.code}`);
    return this.database.runInTransaction(() => this.service.createType(dto));
  }

  // Corrects what an exchange rate says
  @MessagePattern({ cmd: 'org.exchangeRates.update' })
  update(@Payload() dto: UpdateExchangeRateDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.update — id: ${dto.id}`);
    return this.service.updateRate(dto);
  }

  // Renames a rate type and changes how its rates are read
  @MessagePattern({ cmd: 'org.exchangeRates.types.update' })
  updateType(@Payload() dto: UpdateExchangeRateTypeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.types.update — id: ${dto.id}`);
    return this.service.updateType(dto);
  }

  // Sets the rate type each kind of document converts at
  @MessagePattern({ cmd: 'org.exchangeRates.settings.update' })
  updateSettings(@Payload() dto: UpdateExchangeRateSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log('org.exchangeRates.settings.update');
    return this.service.updateSettings(dto);
  }

  // Returns one page of exchange rates
  @MessagePattern({ cmd: 'org.exchangeRates.table' })
  table(@Payload() state: TableState): Promise<{ result: ExchangeRateDto[]; count: number }> {
    this.logger.log('org.exchangeRates.table');
    return this.service.findRatesForTable(state, formatISO(new Date(), { representation: 'date' }));
  }

  // Returns one page of rate types
  @MessagePattern({ cmd: 'org.exchangeRates.types.table' })
  typesTable(@Payload() state: TableState): Promise<{ result: ExchangeRateTypeDto[]; count: number }> {
    this.logger.log('org.exchangeRates.types.table');
    return this.service.findTypesForTable(state);
  }

  // Returns the rate type each kind of document converts at
  @MessagePattern({ cmd: 'org.exchangeRates.settings.find' })
  findSettings(): Promise<ExchangeRateSettingsDto | null> {
    this.logger.log('org.exchangeRates.settings.find');
    return this.service.findSettings();
  }

  // Deletes an exchange rate
  @MessagePattern({ cmd: 'org.exchangeRates.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.delete — id: ${data.id}`);
    return this.service.deleteRate(data.id);
  }

  // Deletes a rate type
  @MessagePattern({ cmd: 'org.exchangeRates.types.delete' })
  deleteType(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`org.exchangeRates.types.delete — id: ${data.id}`);
    return this.database.runInTransaction(() => this.service.deleteType(data.id));
  }
}
