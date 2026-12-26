import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { PRICE_KEY_FIELD_ORDER, priceSearchSequences } from '@/db/schema';
import { PriceSearchSequenceDto } from '../dto/entity/price-search-sequence.dto';
import { CreatePriceSearchSequenceDto } from '../dto/request/create-price-search-sequence.dto';
import type { PriceSearchStepInputDto } from '../dto/request/price-search-step-input.dto';
import { UpdatePriceSearchSequenceDto } from '../dto/request/update-price-search-sequence.dto';
import {
  type PriceSearchSequenceRow,
  PriceSearchSequencesDomainRepository,
  type PriceSearchStepRow,
} from '../repositories/price-search-sequences.repository';

@Injectable()
export class PriceSearchSequencesDomainService {
  private readonly logger = new Logger(PriceSearchSequencesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: priceSearchSequences.name, type: 'string' },
    code: { column: priceSearchSequences.code, type: 'string' },
  };

  constructor(private readonly repository: PriceSearchSequencesDomainRepository) {}

  // Creates a search sequence with its steps in the order given
  async create(data: CreatePriceSearchSequenceDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    const steps = PriceSearchSequencesDomainService.orderedSteps(data.steps);
    await this.assertUnique(data.name, data.code);

    const entity = await this.repository.transaction(async () => {
      const created = await this.repository.create({ code: data.code, name: data.name });
      await this.repository.replaceSteps(created.id, steps);
      return created;
    });

    this.logger.log(`Created price search sequence ${entity.code} (${entity.id})`);
    return {
      success: true,
      message: `Search sequence "${entity.name}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Renames a search sequence and replaces its steps
  async update(id: string, data: Omit<UpdatePriceSearchSequenceDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireSequence(id);
    const steps = PriceSearchSequencesDomainService.orderedSteps(data.steps);
    await this.assertUnique(data.name, undefined, id);

    await this.repository.transaction(async () => {
      await this.repository.update(id, { name: data.name });
      await this.repository.replaceSteps(id, steps);
    });

    this.logger.log(`Updated price search sequence ${existing.code} (${id})`);
    return { success: true, message: `Search sequence "${data.name}" updated.` };
  }

  async findById(id: string): Promise<PriceSearchSequenceDto> {
    return PriceSearchSequencesDomainService.toDto(await this.requireSequence(id));
  }

  // Returns paginated search sequences for the data table
  async findForTable(state: TableState): Promise<{ result: PriceSearchSequenceDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, PriceSearchSequencesDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, PriceSearchSequencesDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PriceSearchSequencesDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(priceSearchSequences.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => PriceSearchSequencesDomainService.toDto(row)), count };
  }

  // Returns paginated search sequence options for select dropdowns
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: priceSearchSequences.id } },
      label: { default: 'name', allowed: { name: priceSearchSequences.name } },
      description: { default: 'code', allowed: { code: priceSearchSequences.code } },
      orderBy: { default: 'name', allowed: { name: priceSearchSequences.name } },
    });
  }

  // Deletes a search sequence; refused while price elements use it
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireSequence(id);
    if (existing.elementCount > 0) {
      throw new ConflictException({
        label: 'Search Sequence In Use',
        detail: `"${existing.name}" is used by ${pluralize('price element', existing.elementCount, true)}. Move them to another search sequence first.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted price search sequence ${existing.code} (${id})`);
    return { success: true, message: `Search sequence "${existing.name}" deleted.` };
  }

  private async requireSequence(id: string): Promise<PriceSearchSequenceRow> {
    const existing = await this.repository.findDetailById(id);
    if (!existing) throw new NotFoundException('Search sequence not found.');
    return existing;
  }

  private async assertUnique(name: string, code: string | undefined, excludeId?: string): Promise<void> {
    const { nameTaken, codeTaken } = await this.repository.findConflicts(name, code, excludeId);
    if (codeTaken) {
      throw new ConflictException({
        label: 'Code Already Exists',
        detail: `A search sequence with code "${code}" already exists.`,
        errors: [{ field: 'code', message: 'Already in use' }],
      });
    }
    if (nameTaken) {
      throw new ConflictException({
        label: 'Name Already Exists',
        detail: `A search sequence named "${name}" already exists.`,
        errors: [{ field: 'name', message: 'Already in use' }],
      });
    }
  }

  // The steps with each key in the fields' own order, so the same fields always read the same; a sequence looks for
  // each set of fields once
  private static orderedSteps(steps: PriceSearchStepInputDto[]): PriceSearchStepRow[] {
    const seen = new Set<string>();
    return steps.map((step) => {
      const keyFields = PRICE_KEY_FIELD_ORDER.filter((field) => step.keyFields.includes(field));
      const key = keyFields.join('+');
      if (seen.has(key)) {
        throw new BadRequestException({
          label: 'Repeated Step',
          detail: 'Each step of a search sequence must look for a different set of fields.',
          errors: [{ field: 'steps', message: 'The same step appears twice' }],
        });
      }
      seen.add(key);
      return { keyFields, isExclusive: step.isExclusive };
    });
  }

  private static toDto(row: PriceSearchSequenceRow): PriceSearchSequenceDto {
    return PriceSearchSequenceDto.from(row, { steps: row.steps, elementCount: row.elementCount });
  }
}
