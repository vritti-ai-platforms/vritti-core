import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, desc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import {
  type ExchangeRate,
  type ExchangeRateType,
  type ExchangeRateUsage,
  type ExchangeRatio,
  exchangeRates,
  exchangeRateTypes,
  resolveExchangeRatio,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';
import { ExchangeRateDto, ExchangeRateSettingsDto, ExchangeRateTypeDto } from '../dto/entity/exchange-rate.dto';
import type {
  CreateExchangeRateDto,
  UpdateExchangeRateDto,
  UpdateExchangeRateSettingsDto,
} from '../dto/request/exchange-rate.dto';
import type { CreateExchangeRateTypeDto, UpdateExchangeRateTypeDto } from '../dto/request/exchange-rate-type.dto';
import {
  ExchangeRatesDomainRepository,
  type ExchangeRateTypeRow,
  ExchangeRateTypesDomainRepository,
} from '../repositories/exchange-rates.repository';

@Injectable()
export class ExchangeRatesDomainService {
  private readonly logger = new Logger(ExchangeRatesDomainService.name);

  private static readonly TYPE_FIELD_MAP: FieldMap = {
    name: { column: exchangeRateTypes.name, type: 'string' },
    code: { column: exchangeRateTypes.code, type: 'string' },
  };

  private static readonly RATE_FIELD_MAP: FieldMap = {
    rateTypeId: { column: exchangeRates.rateTypeId, type: 'string' },
    fromCurrencyCode: { column: exchangeRates.fromCurrencyCode, type: 'string' },
    toCurrencyCode: { column: exchangeRates.toCurrencyCode, type: 'string' },
    validFrom: { column: exchangeRates.validFrom, type: 'string' },
  };

  constructor(
    private readonly typesRepository: ExchangeRateTypesDomainRepository,
    private readonly ratesRepository: ExchangeRatesDomainRepository,
  ) {}

  // Creates a rate type; the organization's first becomes the one every kind of document converts at, in the
  // caller's transaction
  async createType(dto: CreateExchangeRateTypeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    await this.assertTypeNamed(dto.code, dto.name);
    const type = await this.typesRepository.create({
      code: dto.code,
      name: dto.name,
      twoWay: dto.twoWay,
      referenceCurrencyCode: dto.referenceCurrencyCode ?? null,
    });
    if (!(await this.typesRepository.findSettings())) {
      await this.typesRepository.saveSettings({
        purchasingRateTypeId: type.id,
        salesRateTypeId: type.id,
        invoiceRateTypeId: type.id,
        customsRateTypeId: type.id,
      });
    }
    this.logger.log(`Created exchange rate type ${type.code} (${type.id})`);
    return {
      success: true,
      message: `Rate type "${type.name}" created.`,
      data: { id: type.id, code: type.code },
    };
  }

  // Adds a rate of a type from a day on. A type with a reference currency takes only rates against it, and a two-way
  // type keeps a pair in the direction it was first entered
  async createRate(dto: CreateExchangeRateDto): Promise<CreateResponseDto<{ id: string }>> {
    const type = await this.findTypeOrThrow(dto.rateTypeId);
    this.assertPairFitsType(type, dto.fromCurrencyCode, dto.toCurrencyCode);
    if (type.twoWay && (await this.ratesRepository.hasPair(type.id, dto.toCurrencyCode, dto.fromCurrencyCode))) {
      throw new ConflictException({
        label: 'Entered the Other Way Round',
        detail: `"${type.name}" keeps this pair as ${dto.toCurrencyCode} to ${dto.fromCurrencyCode}; enter the rate that way round.`,
        errors: [{ field: 'fromCurrencyCode', message: `Kept as ${dto.toCurrencyCode} to ${dto.fromCurrencyCode}` }],
      });
    }
    if (await this.ratesRepository.startsOn(dto)) {
      throw new ConflictException({
        label: 'Rate Already Starts That Day',
        detail: `"${type.name}" already has a ${dto.fromCurrencyCode} to ${dto.toCurrencyCode} rate from ${dto.validFrom}; change that one.`,
        errors: [{ field: 'validFrom', message: 'A rate already starts that day' }],
      });
    }
    const rate = await this.ratesRepository.create({
      rateTypeId: type.id,
      fromCurrencyCode: dto.fromCurrencyCode,
      toCurrencyCode: dto.toCurrencyCode,
      fromUnits: dto.fromUnits,
      toUnits: dto.toUnits,
      validFrom: dto.validFrom,
    });
    this.logger.log(`Added ${dto.fromCurrencyCode}/${dto.toCurrencyCode} rate from ${dto.validFrom} to ${type.code}`);
    return { success: true, message: 'Exchange rate added.', data: { id: rate.id } };
  }

  // Renames a rate type and changes how its rates are read, as far as the rates it already has allow
  async updateType(dto: UpdateExchangeRateTypeDto): Promise<SuccessResponseDto> {
    const type = await this.findTypeOrThrow(dto.id);
    if (dto.name !== type.name) await this.assertTypeNamed(type.code, dto.name, type.id);
    const referenceCurrencyCode = dto.referenceCurrencyCode ?? null;
    if (dto.twoWay && !type.twoWay && (await this.ratesRepository.hasBothDirections(type.id))) {
      throw new ConflictException({
        label: 'Rates Entered Both Ways',
        detail: `"${type.name}" has a pair of currencies entered in both directions; delete one direction before making it two-way.`,
        errors: [{ field: 'twoWay', message: 'A pair is entered both ways' }],
      });
    }
    if (
      referenceCurrencyCode !== null &&
      referenceCurrencyCode !== type.referenceCurrencyCode &&
      (await this.ratesRepository.hasRateOutside(type.id, referenceCurrencyCode))
    ) {
      throw new ConflictException({
        label: 'Rates Against Other Currencies',
        detail: `"${type.name}" has rates that are not against ${referenceCurrencyCode}; delete them before making it the reference currency.`,
        errors: [{ field: 'referenceCurrencyCode', message: `Some rates are not against ${referenceCurrencyCode}` }],
      });
    }
    await this.typesRepository.update(type.id, { name: dto.name, twoWay: dto.twoWay, referenceCurrencyCode });
    this.logger.log(`Updated exchange rate type ${type.code} (${type.id})`);
    return { success: true, message: `Rate type "${dto.name}" updated.` };
  }

  // Corrects what a rate says
  async updateRate(dto: UpdateExchangeRateDto): Promise<SuccessResponseDto> {
    const rate = await this.findRateOrThrow(dto.id);
    await this.ratesRepository.update(rate.id, { fromUnits: dto.fromUnits, toUnits: dto.toUnits });
    this.logger.log(`Updated exchange rate ${rate.id}`);
    return { success: true, message: 'Exchange rate updated.' };
  }

  // Sets the rate type each kind of document converts at
  async updateSettings(dto: UpdateExchangeRateSettingsDto): Promise<SuccessResponseDto> {
    for (const id of new Set([
      dto.purchasingRateTypeId,
      dto.salesRateTypeId,
      dto.invoiceRateTypeId,
      dto.customsRateTypeId,
    ])) {
      await this.findTypeOrThrow(id);
    }
    await this.typesRepository.saveSettings({
      purchasingRateTypeId: dto.purchasingRateTypeId,
      salesRateTypeId: dto.salesRateTypeId,
      invoiceRateTypeId: dto.invoiceRateTypeId,
      customsRateTypeId: dto.customsRateTypeId,
    });
    this.logger.log('Updated which exchange rate type documents convert at');
    return { success: true, message: 'Rate types for documents updated.' };
  }

  // One page of rate types
  async findTypesForTable(state: TableState): Promise<{ result: ExchangeRateTypeDto[]; count: number }> {
    const fieldMap = ExchangeRatesDomainService.TYPE_FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.typesRepository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, fieldMap),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(exchangeRateTypes.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => ExchangeRateTypeDto.from(row)), count };
  }

  // One page of rates, the latest first
  async findRatesForTable(state: TableState, today: string): Promise<{ result: ExchangeRateDto[]; count: number }> {
    const fieldMap = ExchangeRatesDomainService.RATE_FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.ratesRepository.findForTable(today, {
      where: FilterProcessor.buildWhere(state.filters, fieldMap),
      orderBy:
        orderBy.length > 0
          ? orderBy
          : [desc(exchangeRates.validFrom), asc(exchangeRates.fromCurrencyCode), asc(exchangeRates.toCurrencyCode)],
      limit,
      offset,
    });
    return { result: result.map((row) => ExchangeRateDto.from(row)), count };
  }

  // The rate type each kind of document converts at; nothing until the organization has a rate type
  async findSettings(): Promise<ExchangeRateSettingsDto | null> {
    const settings = await this.typesRepository.findSettings();
    return settings ? ExchangeRateSettingsDto.from(settings) : null;
  }

  // Rate type options for a picker
  findTypesForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.typesRepository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: exchangeRateTypes.id } },
      label: { default: 'name', allowed: { name: exchangeRateTypes.name } },
      description: { default: 'code', allowed: { code: exchangeRateTypes.code } },
      additionals: {
        allowed: {
          twoWay: exchangeRateTypes.twoWay,
          referenceCurrencyCode: exchangeRateTypes.referenceCurrencyCode,
        },
      },
      searchKeys: ['name', 'code'],
      orderBy: { default: 'name', allowed: { name: exchangeRateTypes.name } },
    });
  }

  // What one currency is worth in another on a day for a kind of document: by the rate type it converts at and that
  // type's rates in force, or nothing when the organization keeps no such rate
  async findRatio(usage: ExchangeRateUsage, from: string, to: string, onDate: string): Promise<ExchangeRatio | null> {
    const type = await this.typesRepository.findForUsage(usage);
    if (!type) return null;
    const entries = await this.ratesRepository.findInForce(type.id, [from, to], onDate);
    return resolveExchangeRatio(type, from, to, entries);
  }

  // What one currency is worth in another for a kind of document on a day: one for one in the same currency, else
  // the rate in force, refused when the organization keeps none (SAP refuses a document without a rate too)
  async requireRatio(usage: ExchangeRateUsage, from: string, to: string, onDate: string): Promise<ExchangeRatio> {
    if (from === to) return UNIT_EXCHANGE_RATIO;
    const ratio = await this.findRatio(usage, from, to, onDate);
    if (ratio) return ratio;
    throw new BadRequestException({
      label: 'No Exchange Rate',
      detail: `There is no exchange rate from ${from} to ${to} on ${onDate}. Add one under Exchange Rates.`,
    });
  }

  // Deletes a rate type that has no rates and that no kind of document converts at, unless it is the last one
  async deleteType(id: string): Promise<SuccessResponseDto> {
    const type = await this.findTypeDetailOrThrow(id);
    if (type.rateCount > 0) {
      throw new ConflictException({
        label: 'Rate Type Has Rates',
        detail: `Delete the rates of "${type.name}" before deleting it.`,
      });
    }
    const isUsed = type.usedByPurchasing || type.usedBySales || type.usedByInvoices || type.usedByCustoms;
    if (isUsed) {
      const { count } = await this.typesRepository.findForTable({ orderBy: [], limit: 1, offset: 0 });
      if (count > 1) {
        throw new ConflictException({
          label: 'Rate Type in Use',
          detail: `Documents convert at "${type.name}". Pick another rate type for them first.`,
        });
      }
      await this.typesRepository.deleteSettings();
    }
    await this.typesRepository.delete(type.id);
    this.logger.log(`Deleted exchange rate type ${type.code} (${type.id})`);
    return { success: true, message: `Rate type "${type.name}" deleted.` };
  }

  // Deletes a rate; the one before it for the same pair applies again
  async deleteRate(id: string): Promise<SuccessResponseDto> {
    const rate = await this.findRateOrThrow(id);
    await this.ratesRepository.delete(rate.id);
    this.logger.log(`Deleted exchange rate ${rate.id}`);
    return { success: true, message: 'Exchange rate deleted.' };
  }

  private async findTypeOrThrow(id: string): Promise<ExchangeRateType> {
    const type = await this.typesRepository.findById(id);
    if (!type) throw new NotFoundException('Rate type not found.');
    return type;
  }

  private async findTypeDetailOrThrow(id: string): Promise<ExchangeRateTypeRow> {
    const type = await this.typesRepository.findDetail(id);
    if (!type) throw new NotFoundException('Rate type not found.');
    return type;
  }

  private async findRateOrThrow(id: string): Promise<ExchangeRate> {
    const rate = await this.ratesRepository.findById(id);
    if (!rate) throw new NotFoundException('Exchange rate not found.');
    return rate;
  }

  private async assertTypeNamed(code: string, name: string, exceptId?: string): Promise<void> {
    if (!(await this.typesRepository.isTaken(code, name, exceptId))) return;
    throw new ConflictException({
      label: 'Already Used',
      detail: `Another rate type already has the code "${code}" or the name "${name}".`,
      errors: [{ field: 'name', message: 'Already used by another rate type' }],
    });
  }

  // A rate is between two different currencies, one of them the type's reference currency when it has one
  private assertPairFitsType(type: ExchangeRateType, from: string, to: string): void {
    if (from === to) {
      throw new BadRequestException({
        label: 'Same Currency',
        detail: 'A rate is between two different currencies.',
        errors: [{ field: 'toCurrencyCode', message: 'Pick another currency' }],
      });
    }
    const reference = type.referenceCurrencyCode;
    if (reference === null || from === reference || to === reference) return;
    throw new BadRequestException({
      label: 'Not Against the Reference Currency',
      detail: `"${type.name}" keeps every rate against ${reference}; enter ${from} and ${to} each against ${reference}.`,
      errors: [{ field: 'toCurrencyCode', message: `One side must be ${reference}` }],
    });
  }
}
