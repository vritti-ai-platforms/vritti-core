import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  computedAdditional,
  requestsAdditional,
  type SelectOptionsQueryDto,
  type SelectQueryResult,
  selectPageOptions,
} from '@vritti/api-sdk/select';
import { packagingTypes } from '@/db/schema';
import { PackagingTypeDto, type PackagingTypeMaterial } from '../dto/entity/packaging-type.dto';
import type { CreatePackagingTypeDto } from '../dto/request/create-packaging-type.dto';
import type { UpdatePackagingTypeDto } from '../dto/request/update-packaging-type.dto';
import { PackagingTypeItemsDomainRepository } from '../repositories/packaging-type-items.repository';
import {
  PackagingTypesDomainRepository,
  type PackagingTypeWithItemCount,
} from '../repositories/packaging-types.repository';

@Injectable()
export class PackagingTypesDomainService {
  private readonly logger = new Logger(PackagingTypesDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    code: { column: packagingTypes.code, type: 'string' },
    name: { column: packagingTypes.name, type: 'string' },
    isActive: { column: packagingTypes.isActive, type: 'boolean' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    code: PackagingTypesDomainService.FIELD_MAP.code,
    name: PackagingTypesDomainService.FIELD_MAP.name,
  };

  constructor(
    private readonly repository: PackagingTypesDomainRepository,
    private readonly itemsRepository: PackagingTypeItemsDomainRepository,
  ) {}

  // Creates a packaging type with a code and a name unique in the org; its items are added through their own endpoint
  async create(data: CreatePackagingTypeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    await this.assertUnique({ code: data.code, name: data.name });
    const entity = await this.repository.create(data);
    this.logger.log(`Created packaging type: ${entity.name} (${entity.code})`);
    return {
      success: true,
      message: `Packaging type "${entity.name}" (${entity.code}) created successfully.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Updates a packaging type's code, name, size or active flag
  async update(dto: UpdatePackagingTypeDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    const existing = await this.findDetailOrThrow(id);
    await this.assertUnique(
      {
        code: data.code !== undefined && data.code !== existing.code ? data.code : undefined,
        name: data.name !== undefined && data.name !== existing.name ? data.name : undefined,
      },
      id,
    );
    const updated = await this.repository.update(id, data);
    this.logger.log(`Updated packaging type: ${updated.name} (${id})`);
    return { success: true, message: `Packaging type "${updated.name}" updated successfully.` };
  }

  // Returns a packaging type with the items one package of it uses
  async findById(id: string): Promise<PackagingTypeDto> {
    const existing = await this.findDetailOrThrow(id);
    const items = await this.itemsRepository.findAllByPackagingTypeId(id);
    return PackagingTypeDto.from(existing, items);
  }

  // Returns paginated packaging types with their item counts for the data table; items are not loaded
  async findForTable(state: TableState): Promise<{ result: PackagingTypeDto[]; count: number }> {
    const fieldMap = PackagingTypesDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, PackagingTypesDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(packagingTypes.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => PackagingTypeDto.from(row)), count };
  }

  // Returns active packaging type options for select dropdowns, with each type's size and, when asked for, its materials
  async findForSelect(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    const result = await this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: packagingTypes.id } },
      label: { default: 'name', allowed: { name: packagingTypes.name } },
      description: { default: 'code', allowed: { code: packagingTypes.code } },
      additionals: {
        allowed: {
          length: packagingTypes.length,
          width: packagingTypes.width,
          height: packagingTypes.height,
          materials: computedAdditional<PackagingTypeMaterial[]>(),
        },
      },
      searchKeys: ['name', 'code'],
      orderBy: { default: 'name', allowed: { name: packagingTypes.name, code: packagingTypes.code } },
      where: { isActive: true },
    });
    if (!requestsAdditional(query, 'materials')) return result;
    const materials = await this.itemsRepository.findMaterialsByPackagingTypeIds(
      result.options.map((option) => String(option.value)),
    );
    return {
      ...result,
      options: result.options.map((option) => ({
        ...option,
        additionals: { ...option.additionals, materials: materials.get(String(option.value)) ?? [] },
      })),
    };
  }

  // Deletes a packaging type together with its items
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.findDetailOrThrow(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted packaging type: ${existing.name} (${id})`);
    return { success: true, message: `Packaging type "${existing.name}" deleted successfully.` };
  }

  // Loads a packaging type with its item count, throwing when it is out of reach
  private async findDetailOrThrow(id: string): Promise<PackagingTypeWithItemCount> {
    const packagingType = await this.repository.findDetail(id);
    if (!packagingType) throw new NotFoundException('Packaging type not found.');
    return packagingType;
  }

  // Codes and names are unique per org; only the keys given are checked
  private async assertUnique(keys: { code?: string; name?: string }, excludeId?: string): Promise<void> {
    if (keys.code === undefined && keys.name === undefined) return;
    const { codeTaken, nameTaken } = await this.repository.findConflicts(keys, excludeId);
    if (codeTaken) {
      throw new ConflictException({
        label: 'Duplicate Code',
        detail: `The code "${keys.code}" is already used by another packaging type in this organization.`,
        errors: [{ field: 'code', message: 'Code already in use' }],
      });
    }
    if (nameTaken) {
      throw new ConflictException({
        label: 'Duplicate Name',
        detail: `The name "${keys.name}" is already used by another packaging type in this organization.`,
        errors: [{ field: 'name', message: 'Name already in use' }],
      });
    }
  }
}
