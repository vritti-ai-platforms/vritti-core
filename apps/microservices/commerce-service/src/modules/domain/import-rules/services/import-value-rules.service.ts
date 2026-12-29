import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { asc } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type ImportValueRule, importValueRules } from '@/db/schema';
import { ImportValueRuleDto } from '../dto/entity/import-value-rule.dto';
import type {
  CreateImportValueRuleDto,
  ImportValueRuleFieldsDto,
  UpdateImportValueRuleDto,
} from '../dto/request/import-value-rule.dto';
import { ImportValueRulesDomainRepository } from '../repositories/import-value-rules.repository';

@Injectable()
export class ImportValueRulesDomainService {
  private readonly logger = new Logger(ImportValueRulesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    countryCode: { column: importValueRules.countryCode, type: 'string' },
  };

  constructor(private readonly repository: ImportValueRulesDomainRepository) {}

  // Sets what a country counts in the value it charges import duty on; one rule per country
  async create(dto: CreateImportValueRuleDto): Promise<CreateResponseDto<{ id: string }>> {
    if (await this.repository.hasCountry(dto.countryCode)) {
      throw new ConflictException({
        label: 'Rule Already Set',
        detail: 'This country already has its customs value rule; change it instead.',
        errors: [{ field: 'countryCode', message: 'Already has a rule' }],
      });
    }
    const rule = await this.repository.create({ countryCode: dto.countryCode, ...this.fieldsOf(dto) });
    this.logger.log(`Created customs value rule of ${rule.countryCode} (${rule.id})`);
    return { success: true, message: 'Customs value rule set.', data: { id: rule.id } };
  }

  // Changes what a country counts in the value it charges import duty on
  async update(dto: UpdateImportValueRuleDto): Promise<SuccessResponseDto> {
    const rule = await this.findByIdOrThrow(dto.id);
    await this.repository.update(rule.id, this.fieldsOf(dto));
    this.logger.log(`Updated customs value rule of ${rule.countryCode} (${rule.id})`);
    return { success: true, message: 'Customs value rule updated.' };
  }

  // Returns a country's rule
  async findById(id: string): Promise<ImportValueRuleDto> {
    return ImportValueRuleDto.from(await this.findByIdOrThrow(id));
  }

  // Returns one page of the countries' rules
  async findForTable(state: TableState): Promise<{ result: ImportValueRuleDto[]; count: number }> {
    const fieldMap = ImportValueRulesDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: FilterProcessor.buildSearch(state.search, fieldMap),
      orderBy: orderBy.length > 0 ? orderBy : [asc(importValueRules.countryCode)],
      limit,
      offset,
    });
    return { result: result.map(ImportValueRuleDto.from), count };
  }

  // Deletes a country's rule
  async delete(id: string): Promise<SuccessResponseDto> {
    const rule = await this.findByIdOrThrow(id);
    await this.repository.delete(rule.id);
    this.logger.log(`Deleted customs value rule of ${rule.countryCode} (${rule.id})`);
    return { success: true, message: 'Customs value rule deleted.' };
  }

  // Loads a rule, or refuses an unknown one
  private async findByIdOrThrow(id: string): Promise<ImportValueRule> {
    const rule = await this.repository.findById(id);
    if (!rule) throw new NotFoundException('Customs value rule not found.');
    return rule;
  }

  // Keeps an assumed percentage only for a cost the country counts
  private fieldsOf(dto: ImportValueRuleFieldsDto) {
    const percentOf = (included: boolean, percent: number | null | undefined) =>
      included && percent != null ? new Decimal(percent).toFixed(4) : null;
    return {
      includesFreight: dto.includesFreight,
      includesInsurance: dto.includesInsurance,
      assumedFreightPercent: percentOf(dto.includesFreight, dto.assumedFreightPercent),
      assumedInsurancePercent: percentOf(dto.includesInsurance, dto.assumedInsurancePercent),
    };
  }
}
