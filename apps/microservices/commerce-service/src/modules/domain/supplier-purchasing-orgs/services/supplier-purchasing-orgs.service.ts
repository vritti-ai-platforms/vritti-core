import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type NewSupplierPurchasingOrg,
  PURCHASE_TYPE_FLOWS,
  type PurchaseType,
  parties,
  paymentTerms,
  purchaseTypeLabel,
  type SupplierPurchasingOrg,
  supplierPurchasingOrgs,
  suppliers,
} from '@/db/schema';
import { SupplierPurchasingOrgDto } from '../dto/entity/supplier-purchasing-org.dto';
import type { CreateSupplierPurchasingOrgDto } from '../dto/request/create-supplier-purchasing-org.dto';
import type { SupplierPurchasingOrgFieldsDto } from '../dto/request/supplier-purchasing-org-fields.dto';
import type { UpdateSupplierPurchasingOrgDto } from '../dto/request/update-supplier-purchasing-org.dto';
import { SupplierPurchasingOrgsDomainRepository } from '../repositories/supplier-purchasing-orgs.repository';

type TermValues = Omit<
  NewSupplierPurchasingOrg,
  'id' | 'organizationId' | 'purchasingOrganizationId' | 'supplierId' | 'createdAt' | 'updatedAt'
>;

@Injectable()
export class SupplierPurchasingOrgsDomainService {
  private readonly logger = new Logger(SupplierPurchasingOrgsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    currencyCode: { column: supplierPurchasingOrgs.currencyCode, type: 'string' },
    purchaseType: { column: supplierPurchasingOrgs.purchaseType, type: 'string' },
    paymentTermId: { column: supplierPurchasingOrgs.paymentTermId, type: 'string' },
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    purchasingBlocked: { column: supplierPurchasingOrgs.purchasingBlocked, type: 'boolean' },
    isActive: { column: supplierPurchasingOrgs.isActive, type: 'boolean' },
  };

  // A supplier's records across the organization's purchasing orgs: the purchasing org itself is filtered by id (its name
  // lives in core), the terms by their own columns
  private static readonly SUPPLIER_SEARCH_FIELD_MAP: FieldMap = {
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    currencyCode: { column: supplierPurchasingOrgs.currencyCode, type: 'string' },
  };

  private static readonly SUPPLIER_FILTER_FIELD_MAP: FieldMap = {
    purchasingOrganizationId: { column: supplierPurchasingOrgs.purchasingOrganizationId, type: 'string' },
    currencyCode: { column: supplierPurchasingOrgs.currencyCode, type: 'string' },
    purchaseType: { column: supplierPurchasingOrgs.purchaseType, type: 'string' },
    paymentTermId: { column: supplierPurchasingOrgs.paymentTermId, type: 'string' },
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    approvalEnabled: { column: supplierPurchasingOrgs.approvalEnabled, type: 'boolean' },
    purchasingBlocked: { column: supplierPurchasingOrgs.purchasingBlocked, type: 'boolean' },
    isActive: { column: supplierPurchasingOrgs.isActive, type: 'boolean' },
  };

  constructor(private readonly repository: SupplierPurchasingOrgsDomainRepository) {}

  // Extends a supplier with its buying terms, amounts in the record's currency, to the workspace's purchasing org — or,
  // from the organization workspace, to the purchasing org it names
  async create(
    dto: CreateSupplierPurchasingOrgDto,
    purchasingOrganizationId?: string,
  ): Promise<CreateResponseDto<{ id: string }>> {
    const { supplierId, purchasingBlocked, isActive, ...fields } = dto;
    if (!(await this.repository.supplierExists(supplierId))) throw new NotFoundException('Supplier not found.');
    if (await this.repository.findBySupplier(supplierId, purchasingOrganizationId)) {
      throw new ConflictException({
        label: 'Already Extended',
        detail: 'The supplier is already extended to this purchasing organization.',
        errors: [
          purchasingOrganizationId
            ? { field: 'purchasingOrganizationId', message: 'Already extended' }
            : { field: 'supplierId', message: 'Already extended' },
        ],
      });
    }
    SupplierPurchasingOrgsDomainService.assertPurchaseTypeAvailable(fields.purchaseType);
    const entity = await this.repository.create({
      supplierId,
      ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
      ...SupplierPurchasingOrgsDomainService.toTermValues(fields),
      purchasingBlocked: purchasingBlocked ?? false,
      isActive: isActive ?? true,
    });
    this.logger.log(`Extended supplier ${supplierId} to purchasing org ${entity.purchasingOrganizationId}`);
    return {
      success: true,
      message: purchasingOrganizationId
        ? 'Supplier extended to the purchasing organization.'
        : 'Supplier extended to this purchasing organization.',
      data: { id: entity.id },
    };
  }

  // Replaces a supplier's buying terms in the workspace's purchasing org; a purchase type no longer available stays
  // only while it is unchanged
  async update(dto: UpdateSupplierPurchasingOrgDto): Promise<SuccessResponseDto> {
    const { supplierId, ...fields } = dto;
    const record = await this.findRecordOrThrow(supplierId);
    if (fields.purchaseType !== record.purchaseType) {
      SupplierPurchasingOrgsDomainService.assertPurchaseTypeAvailable(fields.purchaseType);
    }
    await this.repository.update(record.id, SupplierPurchasingOrgsDomainService.toTermValues(fields));
    this.logger.log(`Updated the terms of supplier ${supplierId} in purchasing org ${record.purchasingOrganizationId}`);
    return { success: true, message: 'Buying terms updated.' };
  }

  // Blocks or unblocks buying from the supplier in the workspace's purchasing org
  async setPurchasingBlocked(supplierId: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    const record = await this.findRecordOrThrow(supplierId);
    await this.repository.update(record.id, { purchasingBlocked });
    return {
      success: true,
      message: `Purchasing ${purchasingBlocked ? 'blocked' : 'unblocked'} in this purchasing organization.`,
    };
  }

  // Activates or deactivates the supplier in the workspace's purchasing org
  async setActive(supplierId: string, isActive: boolean): Promise<SuccessResponseDto> {
    const record = await this.findRecordOrThrow(supplierId);
    await this.repository.update(record.id, { isActive });
    return { success: true, message: `Supplier ${isActive ? 'activated' : 'deactivated'} in this purchasing org.` };
  }

  // Returns the supplier's record in the workspace's purchasing org with its names
  async findById(supplierId: string): Promise<SupplierPurchasingOrgDto> {
    const row = await this.repository.findDetail(supplierId);
    if (!row) throw new NotFoundException('The supplier is not extended to this purchasing organization.');
    return SupplierPurchasingOrgDto.from(row);
  }

  // Returns the suppliers extended to the workspace's purchasing org for its table
  async findForTable(state: TableState): Promise<{ result: SupplierPurchasingOrgDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierPurchasingOrgsDomainService.SEARCH_FIELD_MAP,
      ...SupplierPurchasingOrgsDomainService.FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierPurchasingOrgsDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierPurchasingOrgsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(parties.displayName)],
      limit,
      offset,
    });
    return { result: result.map(SupplierPurchasingOrgDto.from), count };
  }

  // Returns one page of a supplier's records in the purchasing orgs the workspace reads — every one of them in the
  // organization workspace — oldest extension first unless sorted
  async findForSupplierTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierPurchasingOrgDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierPurchasingOrgsDomainService.SUPPLIER_SEARCH_FIELD_MAP,
      ...SupplierPurchasingOrgsDomainService.SUPPLIER_FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForSupplierTable(supplierId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierPurchasingOrgsDomainService.SUPPLIER_FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierPurchasingOrgsDomainService.SUPPLIER_SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(supplierPurchasingOrgs.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(SupplierPurchasingOrgDto.from), count };
  }

  // Returns the ids of the purchasing orgs a supplier is extended to, whatever any table shows
  findPurchasingOrgIds(supplierId: string): Promise<string[]> {
    return this.repository.findPurchasingOrgIds(supplierId);
  }

  // Returns every record of a supplier the workspace reads, one per purchasing org
  async findAllForSupplier(supplierId: string): Promise<SupplierPurchasingOrgDto[]> {
    return (await this.repository.findAllForSupplier(supplierId)).map(SupplierPurchasingOrgDto.from);
  }

  // Removes the supplier from the workspace's purchasing org while no purchase order or price of it names the supplier
  async delete(supplierId: string): Promise<SuccessResponseDto> {
    const record = await this.findRecordOrThrow(supplierId);
    const references = await this.repository.countReferences(supplierId);
    const uses = [
      references.purchaseOrders > 0 ? pluralize('purchase order', references.purchaseOrders, true) : null,
      references.prices > 0 ? pluralize('price', references.prices, true) : null,
    ].filter(Boolean);
    if (uses.length > 0) {
      throw new ConflictException({
        label: 'Supplier In Use',
        detail: `The supplier stays in this purchasing organization while ${uses.join(' and ')} name it. Block it instead.`,
      });
    }
    await this.repository.delete(record.id);
    this.logger.log(`Removed supplier ${supplierId} from purchasing org ${record.purchasingOrganizationId}`);
    return { success: true, message: 'Supplier removed from this purchasing organization.' };
  }

  // Loads the supplier's record in the workspace's purchasing org, throwing when it is not extended there
  private async findRecordOrThrow(supplierId: string): Promise<SupplierPurchasingOrg> {
    const record = await this.repository.findBySupplier(supplierId);
    if (!record) throw new NotFoundException('The supplier is not extended to this purchasing organization.');
    return record;
  }

  // Rejects setting a supplier to a purchase type whose flow is not built yet
  private static assertPurchaseTypeAvailable(purchaseType: PurchaseType): void {
    if (PURCHASE_TYPE_FLOWS[purchaseType].available) return;
    throw new BadRequestException({
      label: 'Purchase Type Not Available',
      detail: `${purchaseTypeLabel(purchaseType)} purchasing is not available yet; pick another purchase type.`,
      errors: [{ field: 'purchaseType', message: 'Not available yet' }],
    });
  }

  // Validates the buying terms and turns them into columns, amounts in minor units of the record's currency
  private static toTermValues(fields: SupplierPurchasingOrgFieldsDto): TermValues {
    const currencyCodes = [...new Set(fields.currencyCodes)];
    if (!currencyCodes.includes(fields.currencyCode)) {
      throw new BadRequestException({
        label: 'Order Currency Not Listed',
        detail: 'The order currency must be one of the currencies the purchasing org orders in.',
        errors: [{ field: 'currencyCode', message: 'Not one of the currencies' }],
      });
    }
    const approverUserIds = [...new Set(fields.approverUserIds)];
    if (fields.approvalEnabled && approverUserIds.length === 0) {
      throw new BadRequestException({
        label: 'Approvers Required',
        detail: 'Pick at least one user who approves purchases from this supplier, or turn approval off.',
        errors: [{ field: 'approverUserIds', message: 'Pick at least one approver' }],
      });
    }
    const minor = (amount: CurrencyAmountDto, field: string) =>
      SupplierPurchasingOrgsDomainService.toMinor(amount, fields.currencyCode, field);
    return {
      currencyCode: fields.currencyCode,
      currencyCodes,
      paymentTermId: fields.paymentTermId,
      purchaseType: fields.purchaseType,
      approvalEnabled: fields.approvalEnabled,
      approverUserIds,
      approvalThreshold: fields.approvalThreshold ? minor(fields.approvalThreshold, 'approvalThreshold') : null,
      qualityCheckEnabled: fields.qualityCheckEnabled,
      priceTolerancePct: fields.priceTolerancePct,
      qtyTolerancePct: fields.qtyTolerancePct,
      amountTolerance: minor(fields.amountTolerance, 'amountTolerance'),
      orderRelationshipId: fields.orderRelationshipId ?? null,
      orderEmailCommunicationId: fields.orderEmailCommunicationId ?? null,
      orderPhoneCommunicationId: fields.orderPhoneCommunicationId ?? null,
      incoterms: fields.incoterms?.toUpperCase() ?? null,
      incotermsPlace: fields.incotermsPlace ?? null,
      minOrderValue: fields.minOrderValue ? minor(fields.minOrderValue, 'minOrderValue') : null,
      confirmationRequired: fields.confirmationRequired,
    };
  }

  // Converts an amount of the buying terms to minor units, rejecting one in another currency than the order currency
  private static toMinor(amount: CurrencyAmountDto, currencyCode: string, field: string): bigint {
    if (amount.currency !== currencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `The supplier's amounts in this purchasing organization are in its order currency (${currencyCode}).`,
        errors: [{ field, message: `Must be in ${currencyCode}` }],
      });
    }
    const value = majorToMinor(amount.value, amount.currency, field);
    if (value >= 0n) return value;
    throw new BadRequestException({
      label: 'Invalid Amount',
      detail: 'Amounts on buying terms are zero or more.',
      errors: [{ field, message: 'Cannot be negative' }],
    });
  }
}
