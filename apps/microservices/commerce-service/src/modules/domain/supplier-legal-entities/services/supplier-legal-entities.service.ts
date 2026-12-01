import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  parties,
  partyBankAccounts,
  paymentTerms,
  type Supplier,
  type SupplierLegalEntity,
  supplierExtendedToAnyOf,
  supplierLegalEntities,
  suppliers,
} from '@/db/schema';
import { SupplierLegalEntityDto } from '../dto/entity/supplier-legal-entity.dto';
import type { CreateSupplierLegalEntityDto } from '../dto/request/create-supplier-legal-entity.dto';
import type { UpdateSupplierLegalEntityDto } from '../dto/request/update-supplier-legal-entity.dto';
import { SupplierLegalEntitiesDomainRepository } from '../repositories/supplier-legal-entities.repository';

@Injectable()
export class SupplierLegalEntitiesDomainService {
  private readonly logger = new Logger(SupplierLegalEntitiesDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
    defaultPaymentTermId: { column: supplierLegalEntities.defaultPaymentTermId, type: 'string' },
    defaultPaymentTermName: { column: paymentTerms.name, type: 'string' },
    defaultPaymentMethod: { column: supplierLegalEntities.defaultPaymentMethod, type: 'string' },
    paymentBlocked: { column: supplierLegalEntities.paymentBlocked, type: 'boolean' },
    postingBlocked: { column: supplierLegalEntities.postingBlocked, type: 'boolean' },
    isActive: { column: supplierLegalEntities.isActive, type: 'boolean' },
    purchasingOrganizationId: {
      type: 'string',
      multiExpression: (ids) => supplierExtendedToAnyOf(supplierLegalEntities.supplierId, ids.map(String)),
    },
  };

  // A supplier's records across the organization's legal entities: the legal entity itself is filtered by id (its name
  // lives in core), the invoice data by its own columns
  private static readonly SUPPLIER_SEARCH_FIELD_MAP: FieldMap = {
    defaultPaymentTermName: { column: paymentTerms.name, type: 'string' },
    bankAccountName: { column: partyBankAccounts.accountName, type: 'string' },
  };

  private static readonly SUPPLIER_FILTER_FIELD_MAP: FieldMap = {
    legalEntityId: { column: supplierLegalEntities.legalEntityId, type: 'string' },
    defaultPaymentTermId: { column: supplierLegalEntities.defaultPaymentTermId, type: 'string' },
    defaultPaymentTermName: { column: paymentTerms.name, type: 'string' },
    defaultPaymentMethod: { column: supplierLegalEntities.defaultPaymentMethod, type: 'string' },
    paymentBlocked: { column: supplierLegalEntities.paymentBlocked, type: 'boolean' },
    postingBlocked: { column: supplierLegalEntities.postingBlocked, type: 'boolean' },
    isActive: { column: supplierLegalEntities.isActive, type: 'boolean' },
  };

  constructor(private readonly repository: SupplierLegalEntitiesDomainRepository) {}

  // Extends a supplier of the organization with its invoice and payment data to the request's legal entity — or, from
  // the organization workspace, to the legal entity it names
  async create(
    dto: CreateSupplierLegalEntityDto,
    legalEntityId?: string,
  ): Promise<CreateResponseDto<{ id: string; supplierId: string }>> {
    const supplier = await this.findSupplierOrThrow(dto.supplierId);
    if (await this.repository.findBySupplier(dto.supplierId, legalEntityId)) {
      throw new ConflictException({
        label: 'Already Extended',
        detail: 'The supplier is already extended to this legal entity.',
        errors: [{ field: legalEntityId ? 'legalEntityId' : 'supplierId', message: 'Already extended' }],
      });
    }
    await this.assertPaymentTermUsable(dto.defaultPaymentTermId);
    await this.assertBankAccountUsable(dto.partyBankAccountId, supplier.partyId);
    const entity = await this.repository.create({
      supplierId: dto.supplierId,
      ...(legalEntityId ? { legalEntityId } : {}),
      defaultPaymentTermId: dto.defaultPaymentTermId,
      defaultPaymentMethod: dto.defaultPaymentMethod ?? null,
      partyBankAccountId: dto.partyBankAccountId ?? null,
      paymentBlocked: dto.paymentBlocked,
      postingBlocked: dto.postingBlocked,
      isActive: dto.isActive,
    });
    this.logger.log(`Extended supplier ${supplier.code} to legal entity ${entity.legalEntityId}`);
    return {
      success: true,
      message: legalEntityId
        ? `Supplier "${supplier.code}" extended to the legal entity.`
        : `Supplier "${supplier.code}" extended to this legal entity.`,
      data: { id: entity.id, supplierId: entity.supplierId },
    };
  }

  // Updates the supplier's default payment term, payment method and pay-to account at the request's legal entity
  async update(dto: UpdateSupplierLegalEntityDto): Promise<SuccessResponseDto> {
    const { supplierId, ...data } = dto;
    const record = await this.findBySupplierOrThrow(supplierId);
    const supplier = await this.findSupplierOrThrow(supplierId);
    if (data.defaultPaymentTermId) await this.assertPaymentTermUsable(data.defaultPaymentTermId);
    await this.assertBankAccountUsable(data.partyBankAccountId, supplier.partyId);
    if (Object.keys(data).length > 0) await this.repository.update(record.id, data);
    this.logger.log(`Updated supplier ${supplier.code} at legal entity ${record.legalEntityId}`);
    return { success: true, message: 'Supplier legal-entity data updated.' };
  }

  // Blocks or unblocks paying the supplier at the request's legal entity
  async setPaymentBlocked(supplierId: string, paymentBlocked: boolean): Promise<SuccessResponseDto> {
    const record = await this.findBySupplierOrThrow(supplierId);
    await this.repository.update(record.id, { paymentBlocked });
    return { success: true, message: `Payments ${paymentBlocked ? 'blocked' : 'unblocked'} at this legal entity.` };
  }

  // Blocks or unblocks posting the supplier's invoices at the request's legal entity
  async setPostingBlocked(supplierId: string, postingBlocked: boolean): Promise<SuccessResponseDto> {
    const record = await this.findBySupplierOrThrow(supplierId);
    await this.repository.update(record.id, { postingBlocked });
    return { success: true, message: `Posting ${postingBlocked ? 'blocked' : 'unblocked'} at this legal entity.` };
  }

  // Activates or deactivates the supplier at the request's legal entity
  async setActive(supplierId: string, isActive: boolean): Promise<SuccessResponseDto> {
    const record = await this.findBySupplierOrThrow(supplierId);
    await this.repository.update(record.id, { isActive });
    return { success: true, message: `Supplier ${isActive ? 'activated' : 'deactivated'} at this legal entity.` };
  }

  // Returns the supplier's record at the request's legal entity with its supplier, party, term and account
  async findById(supplierId: string): Promise<SupplierLegalEntityDto> {
    const row = await this.repository.findRow(supplierId);
    if (!row) throw new NotFoundException('Supplier is not extended to this legal entity.');
    return SupplierLegalEntityDto.from(row);
  }

  // Returns the request legal entity's supplier records for the data table
  async findForTable(state: TableState): Promise<{ result: SupplierLegalEntityDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierLegalEntitiesDomainService.SEARCH_FIELD_MAP,
      ...SupplierLegalEntitiesDomainService.FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierLegalEntitiesDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierLegalEntitiesDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(parties.displayName)],
      limit,
      offset,
    });
    return { result: result.map(SupplierLegalEntityDto.from), count };
  }

  // Returns one page of a supplier's records in the legal entities the workspace reads — every one of them in the
  // organization workspace — oldest extension first unless sorted
  async findForSupplierTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierLegalEntityDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierLegalEntitiesDomainService.SUPPLIER_SEARCH_FIELD_MAP,
      ...SupplierLegalEntitiesDomainService.SUPPLIER_FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForSupplierTable(supplierId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierLegalEntitiesDomainService.SUPPLIER_FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierLegalEntitiesDomainService.SUPPLIER_SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(supplierLegalEntities.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(SupplierLegalEntityDto.from), count };
  }

  // Returns the ids of the legal entities a supplier is extended to, whatever any table shows
  findLegalEntityIds(supplierId: string): Promise<string[]> {
    return this.repository.findLegalEntityIds(supplierId);
  }

  // Returns the supplier's record at a legal entity, or undefined when it is not extended there
  findForSupplierAndLegalEntity(supplierId: string, legalEntityId: string): Promise<SupplierLegalEntity | undefined> {
    return this.repository.findBySupplier(supplierId, legalEntityId);
  }

  // Removes the supplier from the request's legal entity, refused while the LE holds billing of it
  async delete(supplierId: string): Promise<SuccessResponseDto> {
    const record = await this.findBySupplierOrThrow(supplierId);
    if (await this.repository.hasBilling(supplierId)) {
      throw new ConflictException({
        label: 'Supplier In Use',
        detail: 'This legal entity holds invoices of the supplier, so its legal-entity data cannot be removed.',
      });
    }
    await this.repository.delete(record.id);
    this.logger.log(`Removed supplier ${supplierId} from legal entity ${record.legalEntityId}`);
    return { success: true, message: 'Supplier removed from this legal entity.' };
  }

  // Loads the supplier's record at the request's legal entity, throwing when it is not extended there
  private async findBySupplierOrThrow(supplierId: string): Promise<SupplierLegalEntity> {
    const record = await this.repository.findBySupplier(supplierId);
    if (!record) throw new NotFoundException('Supplier is not extended to this legal entity.');
    return record;
  }

  // Loads a supplier of the organization, throwing when it does not exist
  private async findSupplierOrThrow(supplierId: string): Promise<Supplier> {
    const supplier = await this.repository.findSupplier(supplierId);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  // Rejects a default payment term that does not exist or is a draft
  private async assertPaymentTermUsable(paymentTermId: string): Promise<void> {
    if (await this.repository.isPaymentTermPublished(paymentTermId)) return;
    throw new BadRequestException({
      label: 'Invalid Payment Term',
      detail: 'The selected payment term does not exist or is still a draft.',
      errors: [{ field: 'defaultPaymentTermId', message: 'Pick a published payment term' }],
    });
  }

  // Rejects a pay-to account that is not one of the supplier's party
  private async assertBankAccountUsable(bankAccountId: string | null | undefined, partyId: string): Promise<void> {
    if (!bankAccountId || (await this.repository.isBankAccountOfParty(bankAccountId, partyId))) return;
    throw new BadRequestException({
      label: 'Invalid Bank Account',
      detail: 'The selected bank account does not belong to this supplier.',
      errors: [{ field: 'partyBankAccountId', message: 'Not an account of this supplier' }],
    });
  }
}
