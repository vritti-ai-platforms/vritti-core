import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, asc, desc, eq } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type ImportTariff, ImportTariffCalculationValues, importCharges, importTariffs } from '@/db/schema';
import { ImportTariffDto } from '../dto/entity/import-tariff.dto';
import type {
  CreateImportTariffDto,
  ImportTariffFieldsDto,
  UpdateImportTariffDto,
} from '../dto/request/import-tariff.dto';
import { ImportTariffsDomainRepository } from '../repositories/import-tariffs.repository';

type StoredTariff = Omit<ImportTariff, 'id' | 'organizationId' | 'chargeId' | 'createdAt' | 'updatedAt'>;

@Injectable()
export class ImportTariffsDomainService {
  private readonly logger = new Logger(ImportTariffsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    countryCode: { column: importCharges.countryCode, type: 'string' },
    chargeId: { column: importTariffs.chargeId, type: 'string' },
    chargeName: { column: importCharges.name, type: 'string' },
    commodityCode: { column: importTariffs.commodityCode, type: 'string' },
    originCountryCode: { column: importTariffs.originCountryCode, type: 'string' },
    validFrom: { column: importTariffs.validFrom, type: 'string' },
    validTo: { column: importTariffs.validTo, type: 'string' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    commodityCode: ImportTariffsDomainService.FIELD_MAP.commodityCode,
    chargeName: ImportTariffsDomainService.FIELD_MAP.chargeName,
  };

  constructor(private readonly repository: ImportTariffsDomainRepository) {}

  // Adds what a charge comes to for some goods from a day on
  async create(dto: CreateImportTariffDto): Promise<CreateResponseDto<{ id: string }>> {
    if (!(await this.repository.hasCharge(dto.chargeId))) throw new NotFoundException('Import charge not found.');
    const tariff = await this.tariffOf(dto);
    await this.assertStartFree({ ...tariff, chargeId: dto.chargeId });
    const created = await this.repository.create({ ...tariff, chargeId: dto.chargeId });
    this.logger.log(`Added import tariff ${created.id} to charge ${dto.chargeId}`);
    return { success: true, message: 'Tariff added.', data: { id: created.id } };
  }

  // Changes a tariff's goods, rate or dates
  async update(dto: UpdateImportTariffDto): Promise<SuccessResponseDto> {
    const existing = await this.findByIdOrThrow(dto.id);
    const tariff = await this.tariffOf(dto);
    await this.assertStartFree({ ...tariff, chargeId: existing.chargeId }, existing.id);
    await this.repository.update(existing.id, tariff);
    this.logger.log(`Updated import tariff ${existing.id}`);
    return { success: true, message: 'Tariff updated.' };
  }

  // Returns a tariff with its charge and unit
  async findById(id: string): Promise<ImportTariffDto> {
    const { result } = await this.repository.findForTable({
      where: eq(importTariffs.id, id),
      orderBy: [],
      limit: 1,
      offset: 0,
    });
    if (result.length === 0) throw new NotFoundException('Tariff not found.');
    return ImportTariffDto.from(result[0]);
  }

  // Returns one page of tariffs, by charge and commodity code, the latest first
  async findForTable(state: TableState): Promise<{ result: ImportTariffDto[]; count: number }> {
    const fieldMap = ImportTariffsDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, ImportTariffsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy:
        orderBy.length > 0
          ? orderBy
          : [
              asc(importCharges.countryCode),
              asc(importCharges.sequence),
              asc(importTariffs.commodityCode),
              desc(importTariffs.validFrom),
            ],
      limit,
      offset,
    });
    return { result: result.map(ImportTariffDto.from), count };
  }

  // Deletes a tariff
  async delete(id: string): Promise<SuccessResponseDto> {
    const tariff = await this.findByIdOrThrow(id);
    await this.repository.delete(tariff.id);
    this.logger.log(`Deleted import tariff ${tariff.id}`);
    return { success: true, message: 'Tariff deleted.' };
  }

  // Loads a tariff, or refuses an unknown one
  private async findByIdOrThrow(id: string): Promise<ImportTariff> {
    const tariff = await this.repository.findById(id);
    if (!tariff) throw new NotFoundException('Tariff not found.');
    return tariff;
  }

  // Refuses a second tariff of a charge for the same goods from the same day
  private async assertStartFree(
    tariff: Pick<ImportTariff, 'chargeId' | 'commodityCode' | 'originCountryCode' | 'validFrom'>,
    exceptId?: string,
  ): Promise<void> {
    if (!(await this.repository.startsOn(tariff, exceptId))) return;
    throw new ConflictException({
      label: 'Tariff Already Starts That Day',
      detail: `The charge already has a tariff for these goods from ${tariff.validFrom}; change that one.`,
      errors: [{ field: 'validFrom', message: 'Another tariff starts that day' }],
    });
  }

  // Works out what a tariff stores: only the percentage or the amount per unit its calculation uses, both required
  private async tariffOf(dto: ImportTariffFieldsDto): Promise<StoredTariff> {
    const takesPercent = dto.calculation !== ImportTariffCalculationValues.PER_QUANTITY;
    const takesAmount = dto.calculation !== ImportTariffCalculationValues.PERCENT;
    const percent = takesPercent && dto.percent != null ? dto.percent : null;
    const amount = takesAmount && dto.amount ? majorToMinor(dto.amount.value, dto.amount.currency, 'amount') : null;
    const uomId = takesAmount && dto.uomId ? dto.uomId : null;
    const errors = [
      ...(takesPercent && percent === null ? [{ field: 'percent', message: 'Percentage is required' }] : []),
      ...(takesPercent && takesAmount && percent === 0 ? [{ field: 'percent', message: 'Must be above zero' }] : []),
      ...(takesAmount && (amount === null || amount <= 0n) ? [{ field: 'amount', message: 'Must be above zero' }] : []),
      ...(takesAmount && uomId === null ? [{ field: 'uomId', message: 'Unit is required' }] : []),
      ...(dto.validTo && dto.validTo < dto.validFrom ? [{ field: 'validTo', message: 'Before the start' }] : []),
    ];
    if (uomId !== null && !(await this.repository.hasUnit(uomId))) {
      errors.push({ field: 'uomId', message: 'Unit not found' });
    }
    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Tariff Not Complete',
        detail: "Check the tariff's rate and dates.",
        errors,
      });
    }
    const commodityCode = dto.commodityCode ? dto.commodityCode.replace(/[ .]/g, '') : '';
    return {
      commodityCode: commodityCode === '' ? null : commodityCode,
      originCountryCode: dto.originCountryCode ? dto.originCountryCode : null,
      calculation: dto.calculation,
      percent: percent === null ? null : new Decimal(percent).toFixed(4),
      amount,
      currencyCode: amount === null || !dto.amount ? null : dto.amount.currency,
      uomId,
      validFrom: dto.validFrom,
      validTo: dto.validTo ? dto.validTo : null,
    };
  }
}
