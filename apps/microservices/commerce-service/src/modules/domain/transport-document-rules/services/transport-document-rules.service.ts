import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { asc, sql } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type TransportDocumentRule, taxJurisdictions, transportDocumentRules } from '@/db/schema';
import { TransportDocumentRuleDto } from '../dto/entity/transport-document-rule.dto';
import type { CreateTransportDocumentRuleDto } from '../dto/request/create-transport-document-rule.dto';
import type { UpdateTransportDocumentRuleDto } from '../dto/request/update-transport-document-rule.dto';
import { TransportDocumentRulesDomainRepository } from '../repositories/transport-document-rules.repository';

export type TransportDocumentRequirement = { documentName: string; threshold: bigint; currencyCode: string };

@Injectable()
export class TransportDocumentRulesDomainService {
  private readonly logger = new Logger(TransportDocumentRulesDomainService.name);

  private static readonly SORT_FIELD_MAP: FieldMap = {
    countryCode: { column: transportDocumentRules.countryCode, type: 'string' },
    jurisdictionName: { column: taxJurisdictions.name, type: 'string' },
    documentName: { column: transportDocumentRules.documentName, type: 'string' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    countryCode: { column: transportDocumentRules.countryCode, type: 'string' },
    jurisdictionName: { column: taxJurisdictions.name, type: 'string' },
    documentName: { column: transportDocumentRules.documentName, type: 'string' },
  };

  constructor(private readonly repository: TransportDocumentRulesDomainRepository) {}

  // Sets the document goods sent from a country, or one of its regions, travel with above a value; one rule per place
  async create(dto: CreateTransportDocumentRuleDto): Promise<CreateResponseDto<{ id: string }>> {
    const jurisdictionId = dto.jurisdictionId ?? null;
    if (jurisdictionId) await this.assertRegionOf(jurisdictionId, dto.countryCode);
    if (await this.repository.findByPlace(dto.countryCode, jurisdictionId)) {
      throw new ConflictException({
        label: 'Rule Already Set',
        detail: jurisdictionId
          ? 'This region already has its own rule; change it instead.'
          : 'This country already has a rule; change it instead.',
        errors: [{ field: jurisdictionId ? 'jurisdictionId' : 'countryCode', message: 'Already has a rule' }],
      });
    }
    const created = await this.repository.create({
      countryCode: dto.countryCode,
      jurisdictionId,
      documentName: dto.documentName,
      threshold: majorToMinor(dto.threshold.value, dto.threshold.currency, 'threshold'),
      currencyCode: dto.threshold.currency,
    });
    this.logger.log(`Created transport document rule ${created.id}`);
    return { success: true, message: `${dto.documentName} rule set.`, data: { id: created.id } };
  }

  // Changes a rule's document name and threshold
  async update(dto: UpdateTransportDocumentRuleDto): Promise<SuccessResponseDto> {
    await this.findByIdOrThrow(dto.id);
    await this.repository.update(dto.id, {
      documentName: dto.documentName,
      threshold: majorToMinor(dto.threshold.value, dto.threshold.currency, 'threshold'),
      currencyCode: dto.threshold.currency,
    });
    this.logger.log(`Updated transport document rule ${dto.id}`);
    return { success: true, message: `${dto.documentName} rule updated.` };
  }

  // Returns one page of the rules, by country and then region, the country-wide rule first
  async findForTable(state: TableState): Promise<{ result: TransportDocumentRuleDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, TransportDocumentRulesDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: FilterProcessor.buildSearch(state.search, TransportDocumentRulesDomainService.SEARCH_FIELD_MAP),
      orderBy:
        orderBy.length > 0
          ? orderBy
          : [
              asc(transportDocumentRules.countryCode),
              sql`${transportDocumentRules.jurisdictionId} is not null`,
              asc(taxJurisdictions.name),
              asc(transportDocumentRules.id),
            ],
      limit,
      offset,
    });
    return { result: result.map(TransportDocumentRuleDto.from), count };
  }

  // The document what is sent from a place travels with: its region's rule, else its country's; none where neither has
  // one
  async resolve(countryCode: string, jurisdictionId: string | null): Promise<TransportDocumentRequirement | null> {
    const rule = await this.repository.findApplicable(countryCode, jurisdictionId);
    if (!rule) return null;
    return { documentName: rule.documentName, threshold: rule.threshold, currencyCode: rule.currencyCode };
  }

  // Removes a rule; a region without its own then follows its country's
  async delete(id: string): Promise<SuccessResponseDto> {
    const rule = await this.findByIdOrThrow(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted transport document rule ${id}`);
    return { success: true, message: `${rule.documentName} rule removed.` };
  }

  // Loads a rule, or refuses an unknown one
  private async findByIdOrThrow(id: string): Promise<TransportDocumentRule> {
    const rule = await this.repository.findById(id);
    if (!rule) throw new NotFoundException('Transport document rule not found.');
    return rule;
  }

  // Refuses a region that doesn't exist or isn't in the country
  private async assertRegionOf(jurisdictionId: string, countryCode: string): Promise<void> {
    const jurisdiction = await this.repository.findJurisdiction(jurisdictionId);
    if (jurisdiction?.countryCode === countryCode) return;
    throw new BadRequestException({
      label: jurisdiction ? 'Region of Another Country' : 'Region Not Found',
      detail: jurisdiction ? `Pick a region of ${countryCode}.` : 'Pick one of the tax jurisdictions.',
      errors: [{ field: 'jurisdictionId', message: jurisdiction ? 'Not in this country' : 'Region not found' }],
    });
  }
}
