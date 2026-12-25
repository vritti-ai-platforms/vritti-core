import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type PriceList, priceLists } from '@/db/schema';
import { PriceListDto } from '../dto/entity/price-list.dto';
import { CreatePriceListDto } from '../dto/request/create-price-list.dto';
import { UpdatePriceListDto } from '../dto/request/update-price-list.dto';
import { PriceListsDomainRepository } from '../repositories/price-lists.repository';

@Injectable()
export class PriceListsDomainService {
  private readonly logger = new Logger(PriceListsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: priceLists.name, type: 'string' },
    code: { column: priceLists.code, type: 'string' },
    isActive: { column: priceLists.isActive, type: 'boolean' },
  };

  constructor(private readonly repository: PriceListsDomainRepository) {}

  // Creates a price list, rejecting a name or code another one holds
  async create(data: CreatePriceListDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    await this.assertUnique(data.name, data.code);
    const entity = await this.repository.create({ code: data.code, name: data.name });
    this.logger.log(`Created price list ${entity.code} (${entity.id})`);
    return {
      success: true,
      message: `Price list "${entity.name}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Renames a price list
  async update(id: string, data: Omit<UpdatePriceListDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requirePriceList(id);
    await this.assertUnique(data.name, undefined, id);
    await this.repository.update(id, { name: data.name });
    this.logger.log(`Updated price list ${existing.code} (${id})`);
    return { success: true, message: `Price list "${data.name}" updated.` };
  }

  // Activates or deactivates a price list
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.requirePriceList(id);
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} price list ${existing.code} (${id})`);
    return { success: true, message: `Price list "${existing.name}" ${isActive ? 'activated' : 'deactivated'}.` };
  }

  async findById(id: string): Promise<PriceListDto> {
    return PriceListDto.from(await this.requirePriceList(id));
  }

  // Returns paginated price lists for the data table
  async findForTable(state: TableState): Promise<{ result: PriceListDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, PriceListsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, PriceListsDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PriceListsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findAllAndCount({
      where: and(filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : [asc(priceLists.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => PriceListDto.from(row)), count };
  }

  // Returns paginated price list options for select dropdowns
  findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: priceLists.id } },
      label: { default: 'name', allowed: { name: priceLists.name } },
      description: { default: 'code', allowed: { code: priceLists.code } },
      orderBy: { default: 'name', allowed: { name: priceLists.name } },
      where: { isActive: true },
    });
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requirePriceList(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted price list ${existing.code} (${id})`);
    return { success: true, message: `Price list "${existing.name}" deleted.` };
  }

  private async requirePriceList(id: string): Promise<PriceList> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Price list not found.');
    return existing;
  }

  private async assertUnique(name: string, code: string | undefined, excludeId?: string): Promise<void> {
    const { nameTaken, codeTaken } = await this.repository.findConflicts(name, code, excludeId);
    if (codeTaken) {
      throw new ConflictException({
        label: 'Code Already Exists',
        detail: `A price list with code "${code}" already exists.`,
        errors: [{ field: 'code', message: 'Already in use' }],
      });
    }
    if (nameTaken) {
      throw new ConflictException({
        label: 'Name Already Exists',
        detail: `A price list named "${name}" already exists.`,
        errors: [{ field: 'name', message: 'Already in use' }],
      });
    }
  }
}
