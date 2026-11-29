import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, desc, ilike, or } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { CostCategoryKindValues, costCategories } from '@/db/schema';
import { CostCategoryDto } from '../dto/entity/cost-category.dto';
import { CreateCostCategoryDto } from '../dto/request/create-cost-category.dto';
import { UpdateCostCategoryDto } from '../dto/request/update-cost-category.dto';
import { CostCategoriesDomainRepository } from '../repositories/cost-categories.repository';

@Injectable()
export class CostCategoriesDomainService {
  private readonly logger = new Logger(CostCategoriesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    name: { column: costCategories.name, type: 'string' },
    code: { column: costCategories.code, type: 'string' },
    kind: { column: costCategories.kind, type: 'string' },
    isActive: { column: costCategories.isActive, type: 'boolean' },
    isSystem: { column: costCategories.isSystem, type: 'boolean' },
  };

  constructor(private readonly repository: CostCategoriesDomainRepository) {}

  async create(data: CreateCostCategoryDto): Promise<CreateResponseDto<CostCategoryDto>> {
    if (data.kind === CostCategoryKindValues.ITEM) {
      const existing = await this.repository.findByKind(CostCategoryKindValues.ITEM);
      if (existing) {
        throw new ConflictException({
          label: 'ITEM category already exists',
          detail: `Only one ITEM-kind cost category is allowed per organization. "${existing.name}" already serves that role — edit or deactivate it first.`,
        });
      }
    }

    const entity = await this.repository.create({
      code: data.code,
      name: data.name,
      kind: data.kind,
      isActive: true,
      isSystem: false,
    });

    this.logger.log(`Created cost category: ${entity.code} (${entity.kind})`);
    return {
      success: true,
      message: `Cost category "${entity.name}" created.`,
      data: CostCategoryDto.from(entity, true),
    };
  }

  async update(id: string, data: Omit<UpdateCostCategoryDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Cost category not found.');

    await this.repository.update(id, data);

    this.logger.log(`Updated cost category: ${existing.code} (${id})`);
    return { success: true, message: `Cost category "${data.name ?? existing.name}" updated successfully.` };
  }

  async deactivate(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Cost category not found.');
    if (!existing.isActive) {
      return { success: true, message: `Cost category "${existing.name}" is already inactive.` };
    }
    await this.repository.setActive(id, false);
    this.logger.log(`Deactivated cost category: ${existing.code} (${id})`);
    return { success: true, message: `Cost category "${existing.name}" deactivated.` };
  }

  async activate(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Cost category not found.');
    if (existing.isActive) {
      return { success: true, message: `Cost category "${existing.name}" is already active.` };
    }
    await this.repository.setActive(id, true);
    this.logger.log(`Activated cost category: ${existing.code} (${id})`);
    return { success: true, message: `Cost category "${existing.name}" activated.` };
  }

  async findById(id: string): Promise<CostCategoryDto> {
    const entity = await this.repository.findById(id);
    if (!entity) throw new NotFoundException('Cost category not found.');
    const refs = await this.repository.countReferences(id);
    return CostCategoryDto.from(entity, refs.costRows === 0 && !entity.isSystem);
  }

  async findForTable(state: TableState): Promise<{ result: CostCategoryDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, CostCategoriesDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, CostCategoriesDomainService.FIELD_MAP);
    const where = and(filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, CostCategoriesDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findAllAndCount({
      where: where || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [desc(costCategories.createdAt)],
      limit,
      offset,
    });

    const refCounts = await Promise.all(rows.map((row) => this.repository.countReferences(row.id)));
    const dtos = rows.map((row, i) => CostCategoryDto.from(row, refCounts[i].costRows === 0 && !row.isSystem));
    return { result: dtos, count };
  }

  // Returns all cost categories (with canDelete) for the mobile plain list — by name, searchable on name + code.
  async list(search?: string): Promise<CostCategoryDto[]> {
    const where = search
      ? or(ilike(costCategories.name, `%${search}%`), ilike(costCategories.code, `%${search}%`))
      : undefined;
    const { result: rows } = await this.repository.findAllAndCount({
      where,
      orderBy: [asc(costCategories.name)],
      limit: 500,
      offset: 0,
    });
    const refCounts = await Promise.all(rows.map((row) => this.repository.countReferences(row.id)));
    return rows.map((row, i) => CostCategoryDto.from(row, refCounts[i].costRows === 0 && !row.isSystem));
  }

  // Returns paginated cost category options, only the active chargeable ones with chargeOnly
  findForSelect(query: SelectOptionsQueryDto, options?: { chargeOnly?: boolean }): Promise<SelectQueryResult> {
    return this.repository.findForSelect(
      {
        ...selectPageOptions(query),
        value: { default: 'id', allowed: { id: costCategories.id } },
        label: { default: 'name', allowed: { name: costCategories.name } },
        description: { default: 'kind', allowed: { kind: costCategories.kind } },
        orderBy: { default: 'name', allowed: { name: costCategories.name, kind: costCategories.kind } },
      },
      options,
    );
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Cost category not found.');
    if (existing.isSystem) {
      throw new ConflictException({
        label: 'System category',
        detail: `Cannot delete "${existing.name}" — it is reserved by the system. Deactivate instead.`,
      });
    }
    const refs = await this.repository.countReferences(id);
    if (refs.costRows > 0) {
      throw new ConflictException({
        label: 'Cost category in use',
        detail: `Cannot delete "${existing.name}" — it is referenced by ${pluralize('cost row', refs.costRows, true)}. Deactivate instead.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted cost category: ${existing.code} (${id})`);
    return { success: true, message: `Cost category "${existing.name}" deleted.` };
  }
}
