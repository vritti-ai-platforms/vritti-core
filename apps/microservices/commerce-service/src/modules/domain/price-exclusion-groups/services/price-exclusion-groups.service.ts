import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { priceExclusionGroups } from '@/db/schema';
import { PriceExclusionGroupDto, type PriceExclusionGroupRow } from '../dto/entity/price-exclusion-group.dto';
import { CreatePriceExclusionGroupDto } from '../dto/request/create-price-exclusion-group.dto';
import { UpdatePriceExclusionGroupDto } from '../dto/request/update-price-exclusion-group.dto';
import { PriceExclusionGroupsDomainRepository } from '../repositories/price-exclusion-groups.repository';

@Injectable()
export class PriceExclusionGroupsDomainService {
  private readonly logger = new Logger(PriceExclusionGroupsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: priceExclusionGroups.name, type: 'string' },
    code: { column: priceExclusionGroups.code, type: 'string' },
  };

  constructor(private readonly repository: PriceExclusionGroupsDomainRepository) {}

  // Creates an exclusion group: the price elements a pricing scheme's exclusion rule weighs against each other
  async create(data: CreatePriceExclusionGroupDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    await this.assertUnique(data.name, data.code);
    await this.assertElements(data.priceElementIds);

    const entity = await this.repository.transaction(async () => {
      const created = await this.repository.create({ code: data.code, name: data.name });
      await this.repository.replaceElements(created.id, data.priceElementIds);
      return created;
    });

    this.logger.log(`Created exclusion group ${entity.code} (${entity.id})`);
    return {
      success: true,
      message: `Exclusion group "${entity.name}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Renames an exclusion group and replaces its price elements
  async update(id: string, data: Omit<UpdatePriceExclusionGroupDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireGroup(id);
    await this.assertUnique(data.name, undefined, id);
    await this.assertElements(data.priceElementIds);

    await this.repository.transaction(async () => {
      await this.repository.update(id, { name: data.name });
      await this.repository.replaceElements(id, data.priceElementIds);
    });

    this.logger.log(`Updated exclusion group ${existing.code} (${id})`);
    return { success: true, message: `Exclusion group "${data.name}" updated.` };
  }

  async findById(id: string): Promise<PriceExclusionGroupDto> {
    return PriceExclusionGroupDto.from(await this.requireGroup(id), await this.repository.findElements([id]));
  }

  // Returns paginated exclusion groups for the data table
  async findForTable(state: TableState): Promise<{ result: PriceExclusionGroupDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, PriceExclusionGroupsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, PriceExclusionGroupsDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PriceExclusionGroupsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(priceExclusionGroups.name)],
      limit,
      offset,
    });
    const elements = await this.repository.findElements(result.map((row) => row.id));
    return { result: result.map((row) => PriceExclusionGroupDto.from(row, elements)), count };
  }

  // Returns paginated exclusion group options for select dropdowns
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: priceExclusionGroups.id } },
      label: { default: 'name', allowed: { name: priceExclusionGroups.name } },
      description: { default: 'code', allowed: { code: priceExclusionGroups.code } },
      orderBy: { default: 'name', allowed: { name: priceExclusionGroups.name } },
    });
  }

  // Deletes an exclusion group; refused while a pricing scheme's exclusion rule uses it
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireGroup(id);
    if (existing.schemeCount > 0) {
      throw new ConflictException({
        label: 'Exclusion Group In Use',
        detail: `"${existing.name}" is on ${pluralize('exclusion rule', existing.schemeCount, true)} of pricing schemes. Remove it from those schemes first.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted exclusion group ${existing.code} (${id})`);
    return { success: true, message: `Exclusion group "${existing.name}" deleted.` };
  }

  private async requireGroup(id: string): Promise<PriceExclusionGroupRow> {
    const existing = await this.repository.findDetailById(id);
    if (!existing) throw new NotFoundException('Exclusion group not found.');
    return existing;
  }

  private async assertElements(priceElementIds: string[]): Promise<void> {
    if ((await this.repository.countElements(priceElementIds)) !== priceElementIds.length) {
      throw new NotFoundException('One of the price elements no longer exists.');
    }
  }

  private async assertUnique(name: string, code: string | undefined, excludeId?: string): Promise<void> {
    const { nameTaken, codeTaken } = await this.repository.findConflicts(name, code, excludeId);
    if (codeTaken) {
      throw new ConflictException({
        label: 'Code Already Exists',
        detail: `An exclusion group with code "${code}" already exists.`,
        errors: [{ field: 'code', message: 'Already in use' }],
      });
    }
    if (nameTaken) {
      throw new ConflictException({
        label: 'Name Already Exists',
        detail: `An exclusion group named "${name}" already exists.`,
        errors: [{ field: 'name', message: 'Already in use' }],
      });
    }
  }
}
