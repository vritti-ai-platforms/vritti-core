import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { and, asc, eq, ne } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type ImportCharge, importCharges } from '@/db/schema';
import { ImportChargeDto } from '../dto/entity/import-charge.dto';
import type {
  CreateImportChargeDto,
  ImportChargeFieldsDto,
  UpdateImportChargeDto,
} from '../dto/request/import-charge.dto';
import { ImportChargesDomainRepository } from '../repositories/import-charges.repository';

type StoredLimits = Pick<ImportCharge, 'minimumAmount' | 'maximumAmount' | 'limitCurrencyCode'>;

@Injectable()
export class ImportChargesDomainService {
  private readonly logger = new Logger(ImportChargesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    countryCode: { column: importCharges.countryCode, type: 'string' },
    code: { column: importCharges.code, type: 'string' },
    name: { column: importCharges.name, type: 'string' },
    kind: { column: importCharges.kind, type: 'string' },
    sequence: { column: importCharges.sequence, type: 'number' },
    isRecoverable: { column: importCharges.isRecoverable, type: 'boolean' },
    isActive: { column: importCharges.isActive, type: 'boolean' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    code: ImportChargesDomainService.FIELD_MAP.code,
    name: ImportChargesDomainService.FIELD_MAP.name,
  };

  constructor(private readonly repository: ImportChargesDomainRepository) {}

  // Adds a duty, import tax or fee a country charges on imports, in the caller's transaction
  async create(dto: CreateImportChargeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    if (await this.repository.findConflict(dto.countryCode, { code: dto.code })) {
      throw new ConflictException({
        label: 'Code Taken',
        detail: `Another import charge of ${dto.countryCode} already has the code "${dto.code}".`,
        errors: [{ field: 'code', message: 'Already used' }],
      });
    }
    await this.assertPlaceFree(dto.countryCode, dto.sequence);
    await this.assertBases(dto, dto.countryCode);
    const { baseChargeIds, minimumAmount, maximumAmount, ...fields } = dto;
    const charge = await this.repository.create({ ...fields, ...this.limitsOf(dto) });
    await this.repository.replaceBases(charge.id, baseChargeIds);
    this.logger.log(`Created import charge ${charge.countryCode}/${charge.code} (${charge.id})`);
    return { success: true, message: `"${charge.name}" added.`, data: { id: charge.id, code: charge.code } };
  }

  // Changes how a charge is worked out, in the caller's transaction
  async update(dto: UpdateImportChargeDto): Promise<SuccessResponseDto> {
    const charge = await this.findByIdOrThrow(dto.id);
    await this.assertPlaceFree(charge.countryCode, dto.sequence, charge.id);
    await this.assertBases(dto, charge.countryCode, charge.id);
    const [dependent] = await this.repository.findBasedOn(charge.id);
    if (dependent && dependent.sequence <= dto.sequence) {
      throw new BadRequestException({
        label: 'Worked Out Too Late',
        detail: `"${dependent.name}" is charged on this one, so this one comes before ${dependent.sequence}.`,
        errors: [{ field: 'sequence', message: `Must be below ${dependent.sequence}` }],
      });
    }
    const { id, baseChargeIds, minimumAmount, maximumAmount, ...fields } = dto;
    await this.repository.update(id, { ...fields, ...this.limitsOf(dto) });
    await this.repository.replaceBases(id, baseChargeIds);
    this.logger.log(`Updated import charge ${charge.countryCode}/${charge.code} (${id})`);
    return { success: true, message: `"${dto.name}" updated.` };
  }

  // Returns a charge with the charges it is based on
  async findById(id: string): Promise<ImportChargeDto> {
    const { result } = await this.repository.findForTable({
      where: eq(importCharges.id, id),
      orderBy: [],
      limit: 1,
      offset: 0,
    });
    if (result.length === 0) throw new NotFoundException('Import charge not found.');
    return ImportChargeDto.from(result[0]);
  }

  // Returns one page of charges, by country in the order they are worked out
  async findForTable(state: TableState): Promise<{ result: ImportChargeDto[]; count: number }> {
    const fieldMap = ImportChargesDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, ImportChargesDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(importCharges.countryCode), asc(importCharges.sequence)],
      limit,
      offset,
    });
    return { result: result.map(ImportChargeDto.from), count };
  }

  // Returns charge options for a picker, in the order they are worked out
  findForSelect(
    query: SelectOptionsQueryDto,
    filters: { countryCode?: string; excludeId?: string },
  ): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: importCharges.id } },
      label: { default: 'name', allowed: { name: importCharges.name } },
      description: {
        default: 'countryCode',
        allowed: { countryCode: importCharges.countryCode, code: importCharges.code },
      },
      searchKeys: ['name', 'code'],
      orderBy: { default: 'sequence', allowed: { sequence: [importCharges.countryCode, importCharges.sequence] } },
      conditions: [
        ...(filters.countryCode ? [eq(importCharges.countryCode, filters.countryCode)] : []),
        ...(filters.excludeId ? [ne(importCharges.id, filters.excludeId)] : []),
      ],
    });
  }

  // Deletes a charge with its tariffs, unless another charge is based on it
  async delete(id: string): Promise<SuccessResponseDto> {
    const charge = await this.findByIdOrThrow(id);
    const [dependent] = await this.repository.findBasedOn(id);
    if (dependent) {
      throw new ConflictException({
        label: 'Another Charge Uses It',
        detail: `"${dependent.name}" is charged on "${charge.name}"; take it off there first.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted import charge ${charge.countryCode}/${charge.code} (${id})`);
    return { success: true, message: `"${charge.name}" deleted.` };
  }

  // Loads a charge, or refuses an unknown one
  private async findByIdOrThrow(id: string): Promise<ImportCharge> {
    const charge = await this.repository.findById(id);
    if (!charge) throw new NotFoundException('Import charge not found.');
    return charge;
  }

  // Refuses a place in the country's sequence another charge has
  private async assertPlaceFree(countryCode: string, sequence: number, exceptId?: string): Promise<void> {
    const taken = await this.repository.findConflict(countryCode, { sequence }, exceptId);
    if (!taken) return;
    throw new ConflictException({
      label: 'Place Taken',
      detail: `"${taken.name}" is already worked out at ${sequence}.`,
      errors: [{ field: 'sequence', message: `Used by ${taken.name}` }],
    });
  }

  // Refuses basing a charge on one of another country or one worked out after it
  private async assertBases(
    dto: Pick<ImportChargeFieldsDto, 'baseChargeIds' | 'sequence'>,
    countryCode: string,
    chargeId?: string,
  ): Promise<void> {
    const bases = await this.repository.findByIds(dto.baseChargeIds);
    const isUnknown = bases.length < dto.baseChargeIds.length || bases.some((base) => base.countryCode !== countryCode);
    const later = bases.find((base) => base.id === chargeId || base.sequence >= dto.sequence);
    if (!isUnknown && !later) return;
    throw new BadRequestException({
      label: isUnknown ? 'Charge of Another Country' : 'Worked Out Later',
      detail:
        later && !isUnknown
          ? `"${later.name}" is worked out at ${later.sequence}; a charge is based only on those before it.`
          : `Pick charges of ${countryCode}.`,
      errors: [{ field: 'baseChargeIds', message: isUnknown ? 'Not of this country' : 'Worked out later' }],
    });
  }

  // Stores the least and the most a charge comes to, both in one currency
  private limitsOf(dto: Pick<ImportChargeFieldsDto, 'minimumAmount' | 'maximumAmount'>): StoredLimits {
    const minimum = this.limitIn(dto.minimumAmount, 'minimumAmount');
    const maximum = this.limitIn(dto.maximumAmount, 'maximumAmount');
    if (minimum && maximum && minimum.currencyCode !== maximum.currencyCode) {
      throw new BadRequestException({
        label: 'Two Currencies',
        detail: 'The least and the most a charge comes to are in one currency.',
        errors: [{ field: 'maximumAmount', message: `Must be in ${minimum.currencyCode}` }],
      });
    }
    if (minimum && maximum && minimum.amount > maximum.amount) {
      throw new BadRequestException({
        label: 'Minimum Above Maximum',
        detail: 'The least a charge comes to is not more than the most it comes to.',
        errors: [{ field: 'minimumAmount', message: 'More than the maximum' }],
      });
    }
    const limit = minimum ?? maximum;
    return {
      minimumAmount: minimum ? minimum.amount : null,
      maximumAmount: maximum ? maximum.amount : null,
      limitCurrencyCode: limit ? limit.currencyCode : null,
    };
  }

  // Reads one entered limit, which is above zero
  private limitIn(
    entered: CurrencyAmountDto | null | undefined,
    field: string,
  ): { amount: bigint; currencyCode: string } | null {
    if (!entered) return null;
    const amount = majorToMinor(entered.value, entered.currency, field);
    if (amount > 0n) return { amount, currencyCode: entered.currency };
    throw new BadRequestException({
      label: 'Amount Required',
      detail: 'A limit is above zero; leave it empty for none.',
      errors: [{ field, message: 'Must be above zero' }],
    });
  }
}
