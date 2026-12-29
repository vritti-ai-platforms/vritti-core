import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, eq, not } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  DEFAULT_PURCHASE_CONTROLS,
  type DeliveryTolerances,
  type NewSupplierPoEnrollment,
  type PurchaseControls,
  PurchaseInvoiceMatchingValues,
  type PurchaseLineControls,
  parties,
  paymentTerms,
  purchaseControlsErrors,
  supplierKindIn,
  supplierPoEnrollmentActive,
  supplierPoEnrollmentPurchasingBlocked,
  supplierPoEnrollments,
  suppliers,
} from '@/db/schema';
import { SupplierPoEnrollmentDto } from '../dto/entity/supplier-po-enrollment.dto';
import { SupplierPoEnrollmentCountsDto } from '../dto/entity/supplier-po-enrollment-counts.dto';
import { SupplierSitePaymentTermDto } from '../dto/entity/supplier-site-payment-term.dto';
import type { CreateSupplierPoEnrollmentDto } from '../dto/request/create-supplier-po-enrollment.dto';
import type { SetSupplierSitePaymentTermDto } from '../dto/request/set-supplier-site-payment-term.dto';
import type { SupplierPoEnrollmentFieldsDto } from '../dto/request/supplier-po-enrollment-fields.dto';
import type { UpdateSupplierPoEnrollmentDto } from '../dto/request/update-supplier-po-enrollment.dto';
import { SupplierPoEnrollmentSiteTermsDomainRepository } from '../repositories/supplier-po-enrollment-site-terms.repository';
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
    confirmation: { column: supplierPoEnrollments.confirmation, type: 'string' },
    invoicing: { column: supplierPoEnrollments.invoicing, type: 'string' },
    ordering: { column: supplierPoEnrollments.ordering, type: 'string' },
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
    confirmation: { column: supplierPoEnrollments.confirmation, type: 'string' },
    invoicing: { column: supplierPoEnrollments.invoicing, type: 'string' },
    ordering: { column: supplierPoEnrollments.ordering, type: 'string' },
    paymentTermId: { column: supplierPoEnrollments.paymentTermId, type: 'string' },
    paymentTermName: { column: paymentTerms.name, type: 'string' },
    approvalEnabled: { column: supplierPoEnrollments.approvalEnabled, type: 'boolean' },
    purchasingBlocked: {
      type: 'boolean',
      expression: (value) => eq(supplierPoEnrollmentPurchasingBlocked, value === 'true'),
    },
    isActive: { type: 'boolean', expression: (value) => eq(supplierPoEnrollmentActive, value === 'true') },
  };

  constructor(
    private readonly repository: SupplierPoEnrollmentsDomainRepository,
    private readonly siteTermsRepository: SupplierPoEnrollmentSiteTermsDomainRepository,
  ) {}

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
    const entity = await this.repository.create({
      supplierId,
      ...(purchasingOrganizationId ? { purchasingOrganizationId } : {}),
      ...SupplierPoEnrollmentsDomainService.toTermValues(fields, supplier.supplyingSiteId !== null),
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
  // from the organization workspace, in the one it names
  async update(
    dto: UpdateSupplierPoEnrollmentDto,
    ordering: SupplierPoEnrollmentOrdering,
    purchasingOrganizationId?: string,
  ): Promise<SuccessResponseDto> {
    const { supplierId, ...fields } = dto;
    const record = await this.findRecordOrThrow(supplierId, purchasingOrganizationId);
    await this.repository.update(record.id, {
      ...SupplierPoEnrollmentsDomainService.toTermValues(fields, record.supplyingSiteId !== null),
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

  // Sets the payment term the orders of one receiving site carry when one of our own sites supplies it, instead of the
  // one on the supplier's terms. Only a site of another company owes anything, so only it takes one
  async setSitePaymentTerm(
    dto: SetSupplierSitePaymentTermDto,
    site: { receivingLegalEntityId: string; supplyingLegalEntityId: string | null },
  ): Promise<SuccessResponseDto> {
    const record = await this.findRecordOrThrow(dto.supplierId);
    if (record.supplyingSiteId === null) {
      throw new BadRequestException({
        label: 'Not One of Our Own Sites',
        detail: 'Only what one of our own sites supplies takes a payment term per receiving site.',
      });
    }
    if (site.receivingLegalEntityId === site.supplyingLegalEntityId) {
      throw new BadRequestException({
        label: 'Same Company',
        detail: 'The receiving site belongs to the company that supplies it, so nothing is owed between them.',
        errors: [{ field: 'siteId', message: 'Belongs to the supplying company' }],
      });
    }
    const isPublished = await this.siteTermsRepository.findTermPublished(dto.paymentTermId);
    if (!isPublished) {
      throw new BadRequestException({
        label: 'Invalid Payment Term',
        detail:
          isPublished === undefined
            ? 'The selected payment term does not exist.'
            : 'The selected payment term is a draft. Pick a published payment term.',
        errors: [{ field: 'paymentTermId', message: 'Pick a published payment term' }],
      });
    }
    await this.siteTermsRepository.upsert({
      purchasingOrganizationId: record.purchasingOrganizationId,
      supplierPoEnrollmentId: record.id,
      receivingSiteId: dto.siteId,
      paymentTermId: dto.paymentTermId,
    });
    this.logger.log(`Set the payment term of supplier ${dto.supplierId} for site ${dto.siteId}`);
    return { success: true, message: 'Payment term set for the site.' };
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

  // Returns the receiving sites whose orders from one of our own sites carry a payment term of their own
  async findSitePaymentTerms(supplierId: string): Promise<SupplierSitePaymentTermDto[]> {
    const record = await this.findRecordOrThrow(supplierId);
    const rows = await this.siteTermsRepository.findByEnrollment(record.id);
    return rows.map((row) => SupplierSitePaymentTermDto.from(row));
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

  // Removes a receiving site's own payment term; its orders carry the one on the supplier's terms again
  async deleteSitePaymentTerm(supplierId: string, siteId: string): Promise<SuccessResponseDto> {
    const record = await this.findRecordOrThrow(supplierId);
    if (!(await this.siteTermsRepository.deleteForSite(record.id, siteId))) {
      throw new NotFoundException('The site has no payment term of its own here.');
    }
    this.logger.log(`Removed the payment term of supplier ${supplierId} for site ${siteId}`);
    return { success: true, message: "The site follows the supplier's payment term again." };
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

  // The controls of the buying terms. One of our own sites moves stock instead of selling it, so it takes none and
  // keeps the defaults; an outside supplier names all three, in a combination that can be followed
  private static controlsOf(fields: SupplierPoEnrollmentFieldsDto, fromOwnSite: boolean): PurchaseControls {
    const { confirmation, invoicing, ordering } = fields;
    if (fromOwnSite) {
      const given = Object.entries({ confirmation, invoicing, ordering }).filter(([, value]) => value !== undefined);
      if (given.length === 0) return DEFAULT_PURCHASE_CONTROLS;
      throw new BadRequestException({
        label: 'One of Our Own Sites',
        detail:
          'This supplier is one of our sites: its stock is ordered, shipped and received, with no supplier invoice to arrange.',
        errors: given.map(([field]) => ({ field, message: 'Leave out for one of our own sites' })),
      });
    }
    if (confirmation === undefined || invoicing === undefined || ordering === undefined) {
      throw new BadRequestException({
        label: 'How the Supplier Is Bought From',
        detail:
          'Say what the supplier sends before the goods, how its invoice comes, and whether goods may arrive with no order.',
        errors: [
          ...(confirmation === undefined ? [{ field: 'confirmation', message: 'Confirmation is required' }] : []),
          ...(invoicing === undefined ? [{ field: 'invoicing', message: 'Invoicing is required' }] : []),
          ...(ordering === undefined ? [{ field: 'ordering', message: 'Ordering is required' }] : []),
        ],
      });
    }
    const controls = { confirmation, invoicing, ordering };
    const errors = purchaseControlsErrors(controls);
    if (errors.length === 0) return controls;
    throw new BadRequestException({
      label: 'These Do Not Go Together',
      detail: 'Goods that arrive with no order have no order to confirm or to announce a shipment against.',
      errors,
    });
  }

  // What the buying terms start each order line with besides the controls: what its invoice is matched to and how far its
  // delivery may stray. One of our own sites ships what arrives, so it keeps none
  private static lineControlsOf(
    fields: SupplierPoEnrollmentFieldsDto,
    fromOwnSite: boolean,
  ): Pick<PurchaseLineControls, 'invoiceMatching' | keyof DeliveryTolerances> {
    const given: Partial<SupplierPoEnrollmentFieldsDto> = fromOwnSite ? {} : fields;
    const unlimitedOverDelivery = given.unlimitedOverDelivery ?? false;
    return {
      invoiceMatching: given.invoiceMatching ?? PurchaseInvoiceMatchingValues.GOODS_RECEIPT,
      underDeliveryTolerancePct: given.underDeliveryTolerancePct ?? 0,
      overDeliveryTolerancePct: unlimitedOverDelivery ? 0 : (given.overDeliveryTolerancePct ?? 0),
      unlimitedOverDelivery,
    };
  }

  // Returns the currencies and amounts of the buying terms. One of our own sites names none and is kept in
  // the supplying site's legal entity's currency, with no approval, tolerances or minimum order; every other purchase
  // type names its currencies and amount tolerance, amounts in its order currency
  private static moneyTermsOf(
    fields: SupplierPoEnrollmentFieldsDto,
    fromOwnSite: boolean,
  ): Pick<TermValues, 'currencyCode' | 'currencyCodes' | 'approvalThreshold' | 'amountTolerance' | 'minOrderValue'> {
    if (fromOwnSite) {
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
      !!fields.incoterms && 'incoterms',
    ].filter((field) => field !== false);
    if (given.length === 0) return;
    throw new BadRequestException({
      label: 'Our Own Sites Are Not Priced',
      detail:
        "Stock from one of our own sites is kept in the supplying site's legal entity's currency, with none of a supplier's buying terms; leave these out.",
      errors: given.map((field) => ({ field, message: 'Leave out for one of our own sites' })),
    });
  }

  // Validates the buying terms and turns them into columns, amounts in minor units of the record's currency
  private static toTermValues(fields: SupplierPoEnrollmentFieldsDto, fromOwnSite: boolean): TermValues {
    const moneyTerms = SupplierPoEnrollmentsDomainService.moneyTermsOf(fields, fromOwnSite);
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
      paymentTermId: fields.paymentTermId,
      ...SupplierPoEnrollmentsDomainService.controlsOf(fields, fromOwnSite),
      ...SupplierPoEnrollmentsDomainService.lineControlsOf(fields, fromOwnSite),
      approvalEnabled: fields.approvalEnabled,
      approverUserIds,
      qualityCheckEnabled: fields.qualityCheckEnabled,
      priceTolerancePct: fields.priceTolerancePct,
      estimatedPriceTolerancePct: fields.estimatedPriceTolerancePct ?? null,
      qtyTolerancePct: fields.qtyTolerancePct,
      incoterms: fields.incoterms?.toUpperCase() ?? null,
      incotermsPlace: fields.incotermsPlace ?? null,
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
