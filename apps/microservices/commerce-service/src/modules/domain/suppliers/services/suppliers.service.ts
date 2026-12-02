import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, sql } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult, selectPageOptions } from '@vritti/api-sdk/select';
import { parties, type Supplier, supplierItems, suppliers } from '@/db/schema';
import { SupplierDetailDto, SupplierDto } from '../dto/entity/supplier.dto';
import { SupplierCountsDto } from '../dto/entity/supplier-counts.dto';
import type { CreateSupplierDto } from '../dto/request/create-supplier.dto';
import type { UpdateSupplierDto } from '../dto/request/update-supplier.dto';
import {
  type SupplierSelectFilters,
  SuppliersDomainRepository,
  type SupplierWithParty,
} from '../repositories/suppliers.repository';

@Injectable()
export class SuppliersDomainService {
  private readonly logger = new Logger(SuppliersDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    code: { column: suppliers.code, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    name: { column: parties.displayName, type: 'string' },
    partyName: { column: parties.displayName, type: 'string' },
    code: { column: suppliers.code, type: 'string' },
    purchasingBlocked: { column: suppliers.purchasingBlocked, type: 'boolean' },
    postingBlocked: { column: suppliers.postingBlocked, type: 'boolean' },
    isActive: { column: suppliers.isActive, type: 'boolean' },
    inventoryItemId: {
      expression: (value, operator) =>
        operator === FilterOperators.NOT_EQUALS
          ? sql`NOT EXISTS (SELECT 1 FROM ${supplierItems} WHERE ${supplierItems.supplierId} = ${suppliers.id} AND ${supplierItems.inventoryItemId} = ${String(value)})`
          : sql`EXISTS (SELECT 1 FROM ${supplierItems} WHERE ${supplierItems.supplierId} = ${suppliers.id} AND ${supplierItems.inventoryItemId} = ${String(value)})`,
      type: 'string',
    },
  };

  constructor(private readonly repository: SuppliersDomainRepository) {}

  // Creates a new supplier of the organization referencing an existing party for its identity
  async create(data: CreateSupplierDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    await this.assertPartyFree(data.partyId);
    await this.assertCodeFree(data.code);
    const entity = await this.repository.create({
      partyId: data.partyId,
      code: data.code,
      notes: data.notes,
      purchasingBlocked: data.purchasingBlocked,
      postingBlocked: data.postingBlocked,
      isActive: data.isActive,
    });

    this.logger.log(`Created supplier: ${entity.code}`);
    return {
      success: true,
      message: `Supplier "${entity.code}" created.`,
      data: { id: entity.id, code: entity.code },
    };
  }

  // Updates a supplier's code and notes
  async update(id: string, data: Omit<UpdateSupplierDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.findByIdOrThrow(id);
    if (data.code && data.code !== existing.code) await this.assertCodeFree(data.code, id);

    if (Object.keys(data).length > 0) {
      await this.repository.update(id, data);
    }

    this.logger.log(`Updated supplier: ${existing.code} (${existing.id})`);
    return { success: true, message: 'Supplier updated successfully.' };
  }

  // Blocks or unblocks buying from a supplier in every purchasing organization
  async setPurchasingBlocked(id: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.repository.update(id, { purchasingBlocked });
    return {
      success: true,
      message: `Purchasing ${purchasingBlocked ? 'blocked' : 'unblocked'} for "${existing.partyName}".`,
    };
  }

  // Blocks or unblocks posting a supplier's invoices and payments in every legal entity
  async setPostingBlocked(id: string, postingBlocked: boolean): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.repository.update(id, { postingBlocked });
    return {
      success: true,
      message: `Posting ${postingBlocked ? 'blocked' : 'unblocked'} for "${existing.partyName}".`,
    };
  }

  // Activates or deactivates a supplier
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.repository.update(id, { isActive });
    return {
      success: true,
      message: `Supplier "${existing.partyName}" ${isActive ? 'activated' : 'deactivated'}.`,
    };
  }

  // Activates or deactivates several suppliers at once
  async bulkSetActive(ids: string[], isActive: boolean): Promise<SuccessResponseDto> {
    const updated = await this.repository.bulkSetActive([...new Set(ids)], isActive);
    return {
      success: true,
      message: `${pluralize('supplier', updated, true)} ${isActive ? 'activated' : 'deactivated'}.`,
    };
  }

  // Returns supplier detail with its party's name, type and tax ID, whether it holds a sales-tax registration, and its
  // purchasing org, LE and item counts
  async findById(id: string): Promise<SupplierDetailDto> {
    const supplier = await this.repository.findDetail(id);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return SupplierDetailDto.fromDetail(supplier);
  }

  // Returns paginated suppliers for the data table with the joined party name
  async findForTable(state: TableState): Promise<{ result: SupplierDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, SuppliersDomainService.FILTER_FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, SuppliersDomainService.SEARCH_FIELD_MAP);
    const where = and(filterWhere, searchWhere);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SuppliersDomainService.SEARCH_FIELD_MAP,
      ...SuppliersDomainService.FILTER_FIELD_MAP,
    });
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findAllWithParty({
      where: where || undefined,
      orderBy: orderBy.length > 0 ? orderBy : [asc(parties.displayName)],
      limit,
      offset,
    });

    return { result: rows.map((row) => SupplierDto.from(row)), count };
  }

  // Counts a supplier's items, party people, purchasing orgs and legal entities, one per tab of its detail page
  async findCounts(id: string): Promise<SupplierCountsDto> {
    return SupplierCountsDto.from(await this.repository.findCountsOrThrow(id));
  }

  // Returns supplier options by the picker's filters
  findForSelect(query: SelectOptionsQueryDto, filters: SupplierSelectFilters): Promise<SelectQueryResult> {
    return this.repository.findForSelectOptions(selectPageOptions(query), filters);
  }

  // Returns supplier options for an item, with the units each supplier sells it in
  findForPricedSelect(
    query: SelectOptionsQueryDto,
    filters: SupplierSelectFilters & { pricedItemId: string },
  ): Promise<SelectQueryResult> {
    return this.repository.findForPricedSelectOptions(selectPageOptions(query), filters);
  }

  // Loads a supplier by id, throwing when it does not exist
  async findByIdOrThrow(id: string): Promise<Supplier> {
    const supplier = await this.repository.findById(id);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  // Loads a supplier joined with its party display name, throwing when it does not exist
  async findWithPartyOrThrow(id: string): Promise<SupplierWithParty> {
    const supplier = await this.repository.findByIdWithParty(id);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  // Deletes a supplier that nothing references
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.findWithPartyOrThrow(id);
    await this.assertNotReferenced(existing);
    await this.repository.delete(id);
    this.logger.log(`Deleted supplier: ${existing.code} (${id})`);
    return { success: true, message: `Supplier "${existing.partyName}" deleted successfully.` };
  }

  // Rejects a party that is already a supplier of the caller's organization
  private async assertPartyFree(partyId: string): Promise<void> {
    const isSupplier = await this.repository.isPartySupplier(partyId);
    if (!isSupplier) return;
    throw new ConflictException({
      label: 'Already A Supplier',
      detail: 'This party is already a supplier of the organization.',
      errors: [{ field: 'partyId', message: 'Already a supplier' }],
    });
  }

  // Rejects a code another supplier of the caller's organization already has
  private async assertCodeFree(code: string, exceptId?: string): Promise<void> {
    if (!(await this.repository.isCodeTaken(code, exceptId))) return;
    throw new ConflictException({
      label: 'Code Taken',
      detail: `Another supplier already has the code "${code}".`,
      errors: [{ field: 'code', message: 'Already used by another supplier' }],
    });
  }

  // Rejects deleting a supplier that purchase orders, quotations or item prices still reference
  private async assertNotReferenced(supplier: SupplierWithParty): Promise<void> {
    const references = await this.repository.countReferences(supplier.id);
    const parts: string[] = [];
    if (references.purchaseOrders > 0) {
      parts.push(`${references.purchaseOrders} ${pluralize('purchase order', references.purchaseOrders)}`);
    }
    if (references.quotations > 0) {
      parts.push(`${references.quotations} ${pluralize('quotation', references.quotations)}`);
    }
    if (references.prices > 0) {
      parts.push(`${references.prices} ${pluralize('item price', references.prices)}`);
    }
    if (parts.length === 0) return;
    throw new ConflictException({
      label: 'Supplier In Use',
      detail: `Cannot delete "${supplier.partyName}" — it is referenced by ${parts.join(', ')}. Remove those references first.`,
    });
  }
}
