import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, eq, not } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  type NewSupplierPoEnrollment,
  PURCHASE_TYPE_FLOWS,
  type PurchaseType,
  parties,
  paymentTerms,
  purchaseTypeLabel,
  supplierKindIn,
  supplierPoEnrollmentActive,
  supplierPoEnrollmentPurchasingBlocked,
  supplierPoEnrollments,
  suppliers,
  transfersStock,
} from '@/db/schema';
import { SupplierPoEnrollmentDto } from '../dto/entity/supplier-po-enrollment.dto';
import { SupplierPoEnrollmentCountsDto } from '../dto/entity/supplier-po-enrollment-counts.dto';
import type { CreateSupplierPoEnrollmentDto } from '../dto/request/create-supplier-po-enrollment.dto';
import type { SupplierPoEnrollmentFieldsDto } from '../dto/request/supplier-po-enrollment-fields.dto';
import type { UpdateSupplierPoEnrollmentDto } from '../dto/request/update-supplier-po-enrollment.dto';
import {
  type SupplierPoEnrollmentOfSupplier,
  SupplierPoEnrollmentsDomainRepository,
} from '../repositories/supplier-po-enrollments.repository';

export type SupplierPoEnrollmentOrdering = Pick<
  NewSupplierPoEnrollment,
  | 'supplierPartyId'
  | 'orderAddressId'
  | 'orderRelationshipId'
  | 'orderPersonPartyId'
  | 'orderEmailCommunicationId'
  | 'orderEmailPartyId'
  | 'orderPhoneCommunicationId'
  | 'orderPhonePartyId'
>;

type TermValues = Omit<
  NewSupplierPoEnrollment,
  | 'id'
  | 'organizationId'
  | 'purchasingOrganizationId'
  | 'supplierId'
  | 'orderEmailChannel'
  | 'orderPhoneChannel'
  | 'createdAt'
  | 'updatedAt'
  | keyof SupplierPoEnrollmentOrdering
>;

@Injectable()
export class SupplierPoEnrollmentsDomainService {
  private readonly logger = new Logger(SupplierPoEnrollmentsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    currencyCode: { column: supplierPoEnrollments.currencyCode, type: 'string' },
    purchaseType: { column: supplierPoEnrollments.purchaseType, type: 'string' },
    paymentTermId: { column: supplierPoEnrollments.paymentTermId, type: 'string' },
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    purchasingBlocked: {
      type: 'boolean',
      expression: (value) => eq(supplierPoEnrollmentPurchasingBlocked, value === 'true'),
    },
    isActive: { type: 'boolean', expression: (value) => eq(supplierPoEnrollmentActive, value === 'true') },
    kind: {
      multiExpression: (values, operator) => {
        const matches = supplierKindIn(values);
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
  };

  // A supplier's records across the organization's purchasing orgs: the purchasing org itself is filtered by id (its name
  // lives in core), the terms by their own columns
  private static readonly SUPPLIER_SEARCH_FIELD_MAP: FieldMap = {
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    currencyCode: { column: supplierPoEnrollments.currencyCode, type: 'string' },
  };

  private static readonly SUPPLIER_FILTER_FIELD_MAP: FieldMap = {
    purchasingOrganizationId: { column: supplierPoEnrollments.purchasingOrganizationId, type: 'string' },
    currencyCode: { column: supplierPoEnrollments.currencyCode, type: 'string' },
    purchaseType: { column: supplierPoEnrollments.purchaseType, type: 'string' },
    paymentTermId: { column: supplierPoEnrollments.paymentTermId, type: 'string' },
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    approvalEnabled: { column: supplierPoEnrollments.approvalEnabled, type: 'boolean' },
    purchasingBlocked: {
      type: 'boolean',
      expression: (value) => eq(supplierPoEnrollmentPurchasingBlocked, value === 'true'),
    },
    isActive: { type: 'boolean', expression: (value) => eq(supplierPoEnrollmentActive, value === 'true') },
  };

  constructor(private readonly repository: SupplierPoEnrollmentsDomainRepository) {}

  // Enrolls a supplier with its buying terms, amounts in the record's currency, and the ordering picks the caller checked
  // against the supplier's pool, to the workspace's purchasing org — or, from the organization workspace, to the
  // purchasing org it names
  async create(
    dto: CreateSupplierPoEnrollmentDto,
    ordering: SupplierPoEnrollmentOrdering,
    purchasingOrganizationId?: string,
  ): Promise<CreateResponseDto<{ id: string }>> {
    const { supplierId, purchasingBlocked, isActive, ...fields } = dto;
    const supplier = await this.repository.findSupplier(supplierId);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    if (await this.repository.findBySupplier(supplierId, purchasingOrganizationId)) {
      throw new ConflictException({
        label: 'Already Enrolled',
        detail: 'The supplier is already enrolled in this purchasing organization.',
        errors: [
          purchasingOrganizationId
            ? { field: 'purchasingOrganizationId', message: 'Already enrolled' }
            : { field: 'supplierId', message: 'Already enrolled' },
        ],
      });
    }
    SupplierPoEnrollmentsDomainService.assertPurchaseTypeAvailable(fields.purchaseType);
    SupplierPoEnrollmentsDomainService.assertPurchaseTypeFitsSupplier(fields.purchaseType, supplier.supplyingSiteId);
    const entity = await this.repository.create({
      supplierId,
      ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
      ...SupplierPoEnrollmentsDomainService.toTermValues(fields),
      ...ordering,
      purchasingBlocked: purchasingBlocked ?? false,
      isActive: isActive ?? true,
    });
    this.logger.log(`Enrolled supplier ${supplierId} to purchasing org ${entity.purchasingOrganizationId}`);
    return {
      success: true,
      message: purchasingOrganizationId
        ? 'Supplier enrolled in the purchasing organization.'
        : 'Supplier enrolled in this purchasing organization.',
      data: { id: entity.id },
    };
  }

  // Replaces a supplier's buying terms and ordering picks (checked by the caller) in the workspace's purchasing org — or,
  // from the organization workspace, in the one it names; a purchase type no longer available stays only while it is
  // unchanged
  async update(
    dto: UpdateSupplierPoEnrollmentDto,
    ordering: SupplierPoEnrollmentOrdering,
    purchasingOrganizationId?: string,
  ): Promise<SuccessResponseDto> {
    const { supplierId, ...fields } = dto;
    const record = await this.findRecordOrThrow(supplierId, purchasingOrganizationId);
    if (fields.purchaseType !== record.purchaseType) {
      SupplierPoEnrollmentsDomainService.assertPurchaseTypeAvailable(fields.purchaseType);
    }
    SupplierPoEnrollmentsDomainService.assertPurchaseTypeFitsSupplier(fields.purchaseType, record.supplyingSiteId);
    await this.repository.update(record.id, {
      ...SupplierPoEnrollmentsDomainService.toTermValues(fields),
      ...ordering,
    });
    this.logger.log(`Updated the terms of supplier ${supplierId} in purchasing org ${record.purchasingOrganizationId}`);
    return { success: true, message: `Buying terms of supplier "${record.supplierCode}" updated.` };
  }

  // Blocks or unblocks buying from the supplier in the workspace's purchasing org — or, from the organization workspace,
  // in the one it names
  async setPurchasingBlocked(
    supplierId: string,
    purchasingBlocked: boolean,
    purchasingOrganizationId?: string,
  ): Promise<SuccessResponseDto> {
    const record = await this.findRecordOrThrow(supplierId, purchasingOrganizationId);
    await this.repository.update(record.id, { purchasingBlocked });
    const where = purchasingOrganizationId ? 'the purchasing organization' : 'this purchasing organization';
    return {
      success: true,
      message: `Purchasing from supplier "${record.supplierCode}" ${purchasingBlocked ? 'blocked' : 'unblocked'} in ${where}.`,
    };
  }

  // Activates or deactivates the supplier in the workspace's purchasing org — or, from the organization workspace, in the
  // one it names
  async setActive(
    supplierId: string,
    isActive: boolean,
    purchasingOrganizationId?: string,
  ): Promise<SuccessResponseDto> {
    const record = await this.findRecordOrThrow(supplierId, purchasingOrganizationId);
    await this.repository.update(record.id, { isActive });
    const where = purchasingOrganizationId ? 'the purchasing organization' : 'this purchasing organization';
    return {
      success: true,
      message: `Supplier "${record.supplierCode}" ${isActive ? 'activated' : 'deactivated'} in ${where}.`,
    };
  }

  // Returns the supplier's record in the workspace's purchasing org with its names
  async findById(supplierId: string): Promise<SupplierPoEnrollmentDto> {
    const row = await this.repository.findDetail(supplierId);
    if (!row) throw new NotFoundException('The supplier is not enrolled in this purchasing organization.');
    return SupplierPoEnrollmentDto.from(row);
  }

  // Returns the suppliers enrolled in the workspace's purchasing org for its table
  async findForTable(state: TableState): Promise<{ result: SupplierPoEnrollmentDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierPoEnrollmentsDomainService.SEARCH_FIELD_MAP,
      ...SupplierPoEnrollmentsDomainService.FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierPoEnrollmentsDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierPoEnrollmentsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(parties.displayName)],
      limit,
      offset,
    });
    return { result: result.map(SupplierPoEnrollmentDto.from), count };
  }

  // Returns one page of a supplier's records in the purchasing orgs the workspace reads — every one of them in the
  // organization workspace — oldest extension first unless sorted
  async findForSupplierTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierPoEnrollmentDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierPoEnrollmentsDomainService.SUPPLIER_SEARCH_FIELD_MAP,
      ...SupplierPoEnrollmentsDomainService.SUPPLIER_FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForSupplierTable(supplierId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierPoEnrollmentsDomainService.SUPPLIER_FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierPoEnrollmentsDomainService.SUPPLIER_SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(supplierPoEnrollments.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(SupplierPoEnrollmentDto.from), count };
  }

  // Returns the ids of the purchasing orgs a supplier is enrolled in, whatever any table shows
  findPurchasingOrgIds(supplierId: string): Promise<string[]> {
    return this.repository.findPurchasingOrgIds(supplierId);
  }

  // Returns every record of a supplier the workspace reads, one per purchasing org
  async findAllForSupplier(supplierId: string): Promise<SupplierPoEnrollmentDto[]> {
    return (await this.repository.findAllForSupplier(supplierId)).map(SupplierPoEnrollmentDto.from);
  }

  // Counts a supplier's items, and its prices, sourcing rules and quotations in the workspace's purchasing org, one per
  // tab of its page
  async findCounts(supplierId: string): Promise<SupplierPoEnrollmentCountsDto> {
    return SupplierPoEnrollmentCountsDto.from(await this.repository.findCountsOrThrow(supplierId));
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
    return { success: true, message: `Supplier "${record.supplierCode}" removed from this purchasing organization.` };
  }

  // Loads the supplier's record in the workspace's purchasing org, or in the one named, throwing when it is not enrolled
  private async findRecordOrThrow(
    supplierId: string,
    purchasingOrganizationId?: string,
  ): Promise<SupplierPoEnrollmentOfSupplier> {
    const record = await this.repository.findBySupplier(supplierId, purchasingOrganizationId);
    if (!record) throw new NotFoundException('The supplier is not enrolled in this purchasing organization.');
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

  // Rejects a purchase type that does not fit the supplier: one of our sites supplies only by stock transfer, and only
  // one of our sites does
  private static assertPurchaseTypeFitsSupplier(purchaseType: PurchaseType, supplyingSiteId: string | null): void {
    if (supplyingSiteId !== null && !transfersStock(purchaseType)) {
      throw new BadRequestException({
        label: 'Internal Supplier Transfers Stock',
        detail: 'This supplier is one of our sites, so it supplies only by stock transfer.',
        errors: [{ field: 'purchaseType', message: 'Must be Stock Transfer' }],
      });
    }
    if (supplyingSiteId === null && transfersStock(purchaseType)) {
      throw new BadRequestException({
        label: 'Stock Transfer Needs an Internal Supplier',
        detail: 'Only one of our sites supplies by stock transfer; pick another purchase type for this supplier.',
        errors: [{ field: 'purchaseType', message: 'Only for internal suppliers' }],
      });
    }
  }

  // Returns the currencies and amounts of the buying terms. A stock transfer is not priced: it takes none and is kept in
  // the supplying site's legal entity's currency, with no approval, tolerances or minimum order; every other purchase
  // type names its currencies and amount tolerance, amounts in its order currency
  private static moneyTermsOf(
    fields: SupplierPoEnrollmentFieldsDto,
  ): Pick<TermValues, 'currencyCode' | 'currencyCodes' | 'approvalThreshold' | 'amountTolerance' | 'minOrderValue'> {
    if (transfersStock(fields.purchaseType)) {
      SupplierPoEnrollmentsDomainService.assertUnpricedTransfer(fields);
      const { supplyingCurrencyCode } = fields;
      if (supplyingCurrencyCode === undefined) {
        throw new BadRequestException({
          label: 'Legal Entity Currency Unknown',
          detail: "The currency of the supplying site's legal entity could not be found; try again.",
        });
      }
      return {
        currencyCode: supplyingCurrencyCode,
        currencyCodes: [supplyingCurrencyCode],
        approvalThreshold: null,
        amountTolerance: 0n,
        minOrderValue: null,
      };
    }
    const { currencyCode, currencyCodes, amountTolerance } = fields;
    if (currencyCode === undefined || currencyCodes === undefined || amountTolerance === undefined) {
      throw new BadRequestException({
        label: 'Currencies Required',
        detail: 'Name the currencies the supplier is ordered in, the default one, and the amount tolerance.',
        errors: [
          ...(currencyCodes === undefined ? [{ field: 'currencyCodes', message: 'Select at least one currency' }] : []),
          ...(currencyCode === undefined ? [{ field: 'currencyCode', message: 'Currency is required' }] : []),
          ...(amountTolerance === undefined
            ? [{ field: 'amountTolerance', message: 'Amount tolerance is required' }]
            : []),
        ],
      });
    }
    const uniqueCodes = [...new Set(currencyCodes)];
    if (!uniqueCodes.includes(currencyCode)) {
      throw new BadRequestException({
        label: 'Order Currency Not Listed',
        detail: 'The order currency must be one of the currencies the purchasing org orders in.',
        errors: [{ field: 'currencyCode', message: 'Not one of the currencies' }],
      });
    }
    const minor = (amount: CurrencyAmountDto, field: string) =>
      SupplierPoEnrollmentsDomainService.toMinor(amount, currencyCode, field);
    return {
      currencyCode,
      currencyCodes: uniqueCodes,
      approvalThreshold: fields.approvalThreshold ? minor(fields.approvalThreshold, 'approvalThreshold') : null,
      amountTolerance: minor(amountTolerance, 'amountTolerance'),
      minOrderValue: fields.minOrderValue ? minor(fields.minOrderValue, 'minOrderValue') : null,
    };
  }

  // Rejects terms on a stock transfer — currencies, amounts, approval, tolerances, quality check, confirmation or
  // incoterms — none of which a transfer between our sites reads
  private static assertUnpricedTransfer(fields: SupplierPoEnrollmentFieldsDto): void {
    const given = [
      fields.currencyCode !== undefined && 'currencyCode',
      fields.currencyCodes !== undefined && 'currencyCodes',
      fields.amountTolerance !== undefined && 'amountTolerance',
      !!fields.approvalThreshold && 'approvalThreshold',
      !!fields.minOrderValue && 'minOrderValue',
      fields.approvalEnabled && 'approvalEnabled',
      fields.priceTolerancePct !== 0 && 'priceTolerancePct',
      fields.qtyTolerancePct !== 0 && 'qtyTolerancePct',
      fields.estimatedPriceTolerancePct != null && 'estimatedPriceTolerancePct',
      fields.qualityCheckEnabled && 'qualityCheckEnabled',
      fields.confirmationRequired && 'confirmationRequired',
      !!fields.incoterms && 'incoterms',
    ].filter((field) => field !== false);
    if (given.length === 0) return;
    throw new BadRequestException({
      label: 'Stock Transfers Are Not Priced',
      detail:
        "A stock transfer between our sites moves at cost in the supplying site's legal entity's currency, with none of a supplier's buying terms; leave these out.",
      errors: given.map((field) => ({ field, message: 'Leave out for a stock transfer' })),
    });
  }

  // Returns the payment term of the buying terms: none for a stock transfer, required for every other purchase type
  private static paymentTermOf(fields: SupplierPoEnrollmentFieldsDto): string | null {
    const paymentTermId = fields.paymentTermId ?? null;
    if (transfersStock(fields.purchaseType)) {
      if (paymentTermId === null) return null;
      throw new BadRequestException({
        label: 'No Payment Term on Stock Transfers',
        detail: 'A stock transfer between our sites is not paid for, so it takes no payment term.',
        errors: [{ field: 'paymentTermId', message: 'Leave empty for a stock transfer' }],
      });
    }
    if (paymentTermId !== null) return paymentTermId;
    throw new BadRequestException({
      label: 'Payment Term Required',
      detail: 'Pick the payment term the supplier is paid on in this purchasing organization.',
      errors: [{ field: 'paymentTermId', message: 'Pick a payment term' }],
    });
  }

  // Validates the buying terms and turns them into columns, amounts in minor units of the record's currency
  private static toTermValues(fields: SupplierPoEnrollmentFieldsDto): TermValues {
    const moneyTerms = SupplierPoEnrollmentsDomainService.moneyTermsOf(fields);
    const approverUserIds = [...new Set(fields.approverUserIds)];
    if (fields.approvalEnabled && approverUserIds.length === 0) {
      throw new BadRequestException({
        label: 'Approvers Required',
        detail: 'Pick at least one user who approves purchases from this supplier, or turn approval off.',
        errors: [{ field: 'approverUserIds', message: 'Pick at least one approver' }],
      });
    }
    return {
      ...moneyTerms,
      paymentTermId: SupplierPoEnrollmentsDomainService.paymentTermOf(fields),
      purchaseType: fields.purchaseType,
      approvalEnabled: fields.approvalEnabled,
      approverUserIds,
      qualityCheckEnabled: fields.qualityCheckEnabled,
      priceTolerancePct: fields.priceTolerancePct,
      estimatedPriceTolerancePct: fields.estimatedPriceTolerancePct ?? null,
      qtyTolerancePct: fields.qtyTolerancePct,
      incoterms: fields.incoterms?.toUpperCase() ?? null,
      incotermsPlace: fields.incotermsPlace ?? null,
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
