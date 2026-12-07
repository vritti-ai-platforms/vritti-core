import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { type PurchasingGroup, purchasingGroups } from '@/db/schema';
import { PurchasingGroupDto } from '../dto/entity/purchasing-group.dto';
import type { CreatePurchasingGroupDto } from '../dto/request/create-purchasing-group.dto';
import type { UpdatePurchasingGroupDto } from '../dto/request/update-purchasing-group.dto';
import {
  PurchasingGroupsDomainRepository,
  type PurchasingGroupWithUsage,
} from '../repositories/purchasing-groups.repository';

@Injectable()
export class PurchasingGroupsDomainService {
  private readonly logger = new Logger(PurchasingGroupsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    code: { column: purchasingGroups.code, type: 'string' },
    name: { column: purchasingGroups.name, type: 'string' },
    email: { column: purchasingGroups.email, type: 'string' },
    phone: { column: purchasingGroups.phone, type: 'string' },
    isActive: { column: purchasingGroups.isActive, type: 'boolean' },
  };

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    code: PurchasingGroupsDomainService.FIELD_MAP.code,
    name: PurchasingGroupsDomainService.FIELD_MAP.name,
    email: PurchasingGroupsDomainService.FIELD_MAP.email,
  };

  constructor(private readonly repository: PurchasingGroupsDomainRepository) {}

  // Creates a purchasing group with a code unique in the org
  async create(data: CreatePurchasingGroupDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    await this.assertCodeFree(data.code);
    const entity = await this.repository.create({
      code: data.code,
      name: data.name,
      email: data.email ?? null,
      phone: data.phone ?? null,
    });
    this.logger.log(`Created purchasing group: ${entity.name} (${entity.code})`);
    return {
      success: true,
      message: `Purchasing group "${entity.name}" (${entity.code}) created successfully.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Updates a purchasing group's code, name or contact details
  async update(id: string, data: Omit<UpdatePurchasingGroupDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.findOrThrow(id);
    if (data.code !== undefined && data.code !== existing.code) await this.assertCodeFree(data.code, id);
    const updated = await this.repository.update(id, data);
    this.logger.log(`Updated purchasing group: ${updated.name} (${id})`);
    return { success: true, message: `Purchasing group "${updated.name}" updated successfully.` };
  }

  // Activates a purchasing group so it can be assigned again, or deactivates it so nothing new takes it; the default
  // group stays active
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.findOrThrow(id);
    if (!isActive && existing.isDefault) {
      throw new ConflictException({
        label: 'Default Purchasing Group',
        detail: `"${existing.name}" is where items without a desk of their own go, so it stays active.`,
      });
    }
    if (existing.isActive === isActive) {
      return {
        success: true,
        message: `Purchasing group "${existing.name}" is already ${isActive ? 'active' : 'inactive'}.`,
      };
    }
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} purchasing group: ${existing.name} (${id})`);
    return {
      success: true,
      message: `Purchasing group "${existing.name}" ${isActive ? 'activated' : 'deactivated'}.`,
    };
  }

  // Returns a purchasing group with what uses it
  async findById(id: string): Promise<PurchasingGroupDto> {
    return PurchasingGroupDto.from(await this.findDetailOrThrow(id));
  }

  // Returns paginated purchasing groups for the data table
  async findForTable(state: TableState): Promise<{ result: PurchasingGroupDto[]; count: number }> {
    const fieldMap = PurchasingGroupsDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, fieldMap),
        FilterProcessor.buildSearch(state.search, PurchasingGroupsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(purchasingGroups.name)],
      limit,
      offset,
    });
    return { result: result.map((row) => PurchasingGroupDto.from(row)), count };
  }

  // Returns purchasing group options, only the active ones unless includeInactive asks for every group
  findForSelect(query: SelectOptionsQueryDto, options?: { includeInactive?: boolean }): Promise<SelectQueryResult> {
    return this.repository.findForSelect({
      ...selectPageOptions(query),
      value: { default: 'id', allowed: { id: purchasingGroups.id } },
      label: { default: 'name', allowed: { name: purchasingGroups.name } },
      description: { default: 'code', allowed: { code: purchasingGroups.code } },
      searchKeys: ['name', 'code'],
      orderBy: {
        default: 'name',
        allowed: {
          name: [{ by: purchasingGroups.isDefault, direction: 'desc' }, purchasingGroups.name],
          code: purchasingGroups.code,
        },
      },
      where: options?.includeInactive ? undefined : { isActive: true },
    });
  }

  // Loads a purchasing group a site item may take, rejecting a missing or inactive one on the field
  async requireAssignable(id: string, field: string): Promise<PurchasingGroup> {
    const group = await this.repository.findById(id);
    if (group?.isActive) return group;
    throw new BadRequestException({
      label: group ? 'Purchasing Group Inactive' : 'Purchasing Group Not Found',
      detail: group
        ? `"${group.name}" is inactive. Activate it or pick another purchasing group.`
        : 'The selected purchasing group does not exist. Pick another purchasing group.',
      errors: [{ field, message: group ? 'Purchasing group inactive' : 'Purchasing group not found' }],
    });
  }

  // Returns the organization's default purchasing group, adding General Purchasing the first time it is needed
  async findOrCreateDefault(): Promise<PurchasingGroup> {
    const existing = await this.repository.findDefault();
    if (existing) return existing;
    await this.repository.insertDefault();
    const created = await this.repository.findDefault();
    if (created) return created;
    throw new ConflictException({
      label: 'No Default Purchasing Group',
      detail: 'Another purchasing group already uses the code "general". Rename it so General Purchasing can be added.',
    });
  }

  // Deletes a purchasing group nothing uses yet; once a site item or a purchasing document carries it, it can only be
  // deactivated so its history keeps its name, and the default group is never deleted
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.findDetailOrThrow(id);
    if (existing.isDefault) {
      throw new ConflictException({
        label: 'Default Purchasing Group',
        detail: `"${existing.name}" is where items without a desk of their own go, so it cannot be deleted.`,
      });
    }
    const references: [number, string][] = [
      [Number(existing.siteItemCount), 'site item'],
      [Number(existing.purchaseItemCount), 'purchase item'],
      [Number(existing.purchaseOrderCount), 'purchase order'],
    ];
    const parts = references.filter(([n]) => n > 0).map(([n, label]) => pluralize(label, n, true));
    if (parts.length > 0) {
      throw new ConflictException({
        label: 'Purchasing Group In Use',
        detail: `"${existing.name}" is set on ${this.listOf(parts)}. Deactivate it instead.`,
      });
    }
    await this.repository.delete(id);
    this.logger.log(`Deleted purchasing group: ${existing.name} (${id})`);
    return { success: true, message: `Purchasing group "${existing.name}" deleted successfully.` };
  }

  // Loads a purchasing group, throwing when it is out of reach
  private async findOrThrow(id: string): Promise<PurchasingGroup> {
    const group = await this.repository.findById(id);
    if (!group) throw new NotFoundException('Purchasing group not found.');
    return group;
  }

  // Loads a purchasing group with what uses it, throwing when it is out of reach
  private async findDetailOrThrow(id: string): Promise<PurchasingGroupWithUsage> {
    const group = await this.repository.findDetail(id);
    if (!group) throw new NotFoundException('Purchasing group not found.');
    return group;
  }

  // Codes are unique per org
  private async assertCodeFree(code: string, excludeId?: string): Promise<void> {
    if (!(await this.repository.isCodeTaken(code, excludeId))) return;
    throw new ConflictException({
      label: 'Duplicate Code',
      detail: `The code "${code}" is already used by another purchasing group in this organization.`,
      errors: [{ field: 'code', message: 'Code already in use' }],
    });
  }

  // Joins counted references as "a, b and c"
  private listOf(parts: string[]): string {
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  }
}
