import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterOperators, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { and, asc, eq, not } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  parties,
  partyBankAccounts,
  paymentTerms,
  type Supplier,
  type SupplierLeEnrollment,
  supplierEnrolledInAnyOf,
  supplierKindIn,
  supplierLeEnrollmentActive,
  supplierLeEnrollmentPaymentBlocked,
  supplierLeEnrollmentPostingBlocked,
  supplierLeEnrollments,
  suppliers,
} from '@/db/schema';
import { SupplierLeEnrollmentDto } from '../dto/entity/supplier-le-enrollment.dto';
import type { CreateSupplierLeEnrollmentDto } from '../dto/request/create-supplier-le-enrollment.dto';
import type { UpdateSupplierLeEnrollmentDto } from '../dto/request/update-supplier-le-enrollment.dto';
import {
  canPayWith,
  fieldBlocking,
  fieldsRequiredBy,
  type PaymentAccount,
  type PaymentAccountField,
  paymentMethodLabel,
} from '../payment-methods';
import {
  type SupplierLeEnrollmentOfSupplier,
  SupplierLeEnrollmentsDomainRepository,
} from '../repositories/supplier-le-enrollments.repository';

@Injectable()
export class SupplierLeEnrollmentsDomainService {
  private readonly logger = new Logger(SupplierLeEnrollmentsDomainService.name);

  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
  };

  private static readonly FILTER_FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    supplierCode: { column: suppliers.code, type: 'string' },
    defaultPaymentTermId: { column: supplierLeEnrollments.defaultPaymentTermId, type: 'string' },
    defaultPaymentTermName: { column: paymentTerms.name, type: 'string' },
    preferredPaymentMethod: { column: supplierLeEnrollments.preferredPaymentMethod, type: 'string' },
    paymentBlocked: {
      type: 'boolean',
      expression: (value) => eq(supplierLeEnrollmentPaymentBlocked, value === 'true'),
    },
    postingBlocked: {
      type: 'boolean',
      expression: (value) => eq(supplierLeEnrollmentPostingBlocked, value === 'true'),
    },
    isActive: { type: 'boolean', expression: (value) => eq(supplierLeEnrollmentActive, value === 'true') },
    purchasingOrganizationId: {
      type: 'string',
      multiExpression: (ids) => supplierEnrolledInAnyOf(supplierLeEnrollments.supplierId, ids.map(String)),
    },
    kind: {
      multiExpression: (values, operator) => {
        const matches = supplierKindIn(values);
        return operator === FilterOperators.IS_NOT_ANY_OF ? not(matches) : matches;
      },
      type: 'string',
    },
  };

  // A supplier's records across the organization's legal entities: the legal entity itself is filtered by id (its name
  // lives in core), the invoice data by its own columns
  private static readonly SUPPLIER_SEARCH_FIELD_MAP: FieldMap = {
    defaultPaymentTermName: { column: paymentTerms.name, type: 'string' },
    bankAccountName: { column: partyBankAccounts.accountName, type: 'string' },
  };

  private static readonly SUPPLIER_FILTER_FIELD_MAP: FieldMap = {
    legalEntityId: { column: supplierLeEnrollments.legalEntityId, type: 'string' },
    defaultPaymentTermId: { column: supplierLeEnrollments.defaultPaymentTermId, type: 'string' },
    defaultPaymentTermName: { column: paymentTerms.name, type: 'string' },
    preferredPaymentMethod: { column: supplierLeEnrollments.preferredPaymentMethod, type: 'string' },
    paymentBlocked: {
      type: 'boolean',
      expression: (value) => eq(supplierLeEnrollmentPaymentBlocked, value === 'true'),
    },
    postingBlocked: {
      type: 'boolean',
      expression: (value) => eq(supplierLeEnrollmentPostingBlocked, value === 'true'),
    },
    isActive: { type: 'boolean', expression: (value) => eq(supplierLeEnrollmentActive, value === 'true') },
  };

  constructor(private readonly repository: SupplierLeEnrollmentsDomainRepository) {}

  // Enrolls a supplier of the organization with its invoice and payment data to the request's legal entity — or, from
  // the organization workspace, to the legal entity it names
  async create(
    dto: CreateSupplierLeEnrollmentDto,
    legalEntityId?: string,
  ): Promise<CreateResponseDto<{ id: string; supplierId: string }>> {
    const supplier = await this.findSupplierOrThrow(dto.supplierId);
    if (await this.repository.findBySupplier(dto.supplierId, legalEntityId)) {
      throw new ConflictException({
        label: 'Already Enrolled',
        detail: 'The supplier is already enrolled in this legal entity.',
        errors: [{ field: legalEntityId ? 'legalEntityId' : 'supplierId', message: 'Already enrolled' }],
      });
    }
    const defaultPaymentTermId = await this.defaultPaymentTermOf(supplier.supplyingSiteId, dto.defaultPaymentTermId);
    await this.assertPreferredPaymentUsable(
      dto.preferredBankAccountId ?? null,
      dto.preferredPaymentMethod ?? null,
      supplier.partyId,
    );
    const entity = await this.repository.create({
      supplierId: dto.supplierId,
      ...(legalEntityId ? { legalEntityId } : {}),
      defaultPaymentTermId,
      preferredPaymentMethod: dto.preferredPaymentMethod ?? null,
      preferredBankAccountId: dto.preferredBankAccountId ?? null,
      paymentBlocked: dto.paymentBlocked,
      postingBlocked: dto.postingBlocked,
      isActive: dto.isActive,
    });
    this.logger.log(`Enrolled supplier ${supplier.code} to legal entity ${entity.legalEntityId}`);
    return {
      success: true,
      message: legalEntityId
        ? `Supplier "${supplier.code}" enrolled in the legal entity.`
        : `Supplier "${supplier.code}" enrolled in this legal entity.`,
      data: { id: entity.id, supplierId: entity.supplierId },
    };
  }

  // Updates the supplier's default payment term, payment method and pay-to account at the request's legal entity — or,
  // from the organization workspace, at the one it names
  async update(dto: UpdateSupplierLeEnrollmentDto, legalEntityId?: string): Promise<SuccessResponseDto> {
    const { supplierId, ...data } = dto;
    const record = await this.findBySupplierOrThrow(supplierId, legalEntityId);
    if (data.defaultPaymentTermId !== undefined) {
      await this.defaultPaymentTermOf(record.supplyingSiteId, data.defaultPaymentTermId);
    }
    await this.assertPreferredPaymentUsable(
      data.preferredBankAccountId === undefined ? record.preferredBankAccountId : data.preferredBankAccountId,
      data.preferredPaymentMethod === undefined ? record.preferredPaymentMethod : data.preferredPaymentMethod,
      record.supplierPartyId,
    );
    if (Object.keys(data).length > 0) await this.repository.update(record.id, data);
    this.logger.log(`Updated supplier ${record.supplierCode} at legal entity ${record.legalEntityId}`);
    return { success: true, message: `Legal-entity data of supplier "${record.supplierCode}" updated.` };
  }

  // Blocks or unblocks paying the supplier at the request's legal entity — or, from the organization workspace, at the
  // one it names
  async setPaymentBlocked(
    supplierId: string,
    paymentBlocked: boolean,
    legalEntityId?: string,
  ): Promise<SuccessResponseDto> {
    const record = await this.findBySupplierOrThrow(supplierId, legalEntityId);
    await this.repository.update(record.id, { paymentBlocked });
    const where = legalEntityId ? 'the legal entity' : 'this legal entity';
    return {
      success: true,
      message: `Payments to supplier "${record.supplierCode}" ${paymentBlocked ? 'blocked' : 'unblocked'} at ${where}.`,
    };
  }

  // Blocks or unblocks posting the supplier's invoices at the request's legal entity — or, from the organization
  // workspace, at the one it names
  async setPostingBlocked(
    supplierId: string,
    postingBlocked: boolean,
    legalEntityId?: string,
  ): Promise<SuccessResponseDto> {
    const record = await this.findBySupplierOrThrow(supplierId, legalEntityId);
    await this.repository.update(record.id, { postingBlocked });
    const where = legalEntityId ? 'the legal entity' : 'this legal entity';
    return {
      success: true,
      message: `Posting for supplier "${record.supplierCode}" ${postingBlocked ? 'blocked' : 'unblocked'} at ${where}.`,
    };
  }

  // Activates or deactivates the supplier at the request's legal entity — or, from the organization workspace, at the one
  // it names
  async setActive(supplierId: string, isActive: boolean, legalEntityId?: string): Promise<SuccessResponseDto> {
    const record = await this.findBySupplierOrThrow(supplierId, legalEntityId);
    await this.repository.update(record.id, { isActive });
    const where = legalEntityId ? 'the legal entity' : 'this legal entity';
    return {
      success: true,
      message: `Supplier "${record.supplierCode}" ${isActive ? 'activated' : 'deactivated'} at ${where}.`,
    };
  }

  // Refuses a site of ours selling to another legal entity it has no record in, is inactive in, or whose posting of
  // its invoices is blocked
  async assertSellsTo(supplierId: string, legalEntityId: string): Promise<void> {
    const row = await this.repository.findRow(supplierId, legalEntityId);
    if (!row) {
      throw new BadRequestException({
        label: 'Not Enrolled in the Legal Entity',
        detail: 'The supplier is a site of another of our companies; enroll it in the receiving legal entity first.',
      });
    }
    if (!row.isActive || row.postingBlocked) {
      throw new BadRequestException({
        label: row.isActive ? 'Posting Blocked' : 'Supplier Inactive',
        detail: row.isActive
          ? `The receiving legal entity has blocked posting invoices of ${row.supplierCode}.`
          : `${row.supplierCode} is inactive in the receiving legal entity.`,
      });
    }
  }

  // Returns the supplier's record at the request's legal entity with its supplier, party, term and account
  async findById(supplierId: string): Promise<SupplierLeEnrollmentDto> {
    const row = await this.repository.findRow(supplierId);
    if (!row) throw new NotFoundException('Supplier is not enrolled in this legal entity.');
    return SupplierLeEnrollmentDto.from(row);
  }

  // Returns the request legal entity's supplier records for the data table
  async findForTable(state: TableState): Promise<{ result: SupplierLeEnrollmentDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierLeEnrollmentsDomainService.SEARCH_FIELD_MAP,
      ...SupplierLeEnrollmentsDomainService.FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForTable({
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierLeEnrollmentsDomainService.FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierLeEnrollmentsDomainService.SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(parties.displayName)],
      limit,
      offset,
    });
    return { result: result.map(SupplierLeEnrollmentDto.from), count };
  }

  // Returns one page of a supplier's records in the legal entities the workspace reads — every one of them in the
  // organization workspace — oldest extension first unless sorted
  async findForSupplierTable(
    supplierId: string,
    state: TableState,
  ): Promise<{ result: SupplierLeEnrollmentDto[]; count: number }> {
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, {
      ...SupplierLeEnrollmentsDomainService.SUPPLIER_SEARCH_FIELD_MAP,
      ...SupplierLeEnrollmentsDomainService.SUPPLIER_FILTER_FIELD_MAP,
    });
    const { result, count } = await this.repository.findForSupplierTable(supplierId, {
      where: and(
        FilterProcessor.buildWhere(state.filters, SupplierLeEnrollmentsDomainService.SUPPLIER_FILTER_FIELD_MAP),
        FilterProcessor.buildSearch(state.search, SupplierLeEnrollmentsDomainService.SUPPLIER_SEARCH_FIELD_MAP),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [asc(supplierLeEnrollments.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(SupplierLeEnrollmentDto.from), count };
  }

  // Returns the ids of the legal entities a supplier is enrolled in, whatever any table shows
  findLegalEntityIds(supplierId: string): Promise<string[]> {
    return this.repository.findLegalEntityIds(supplierId);
  }

  // Returns the supplier's record at a legal entity, or undefined when it is not enrolled there
  findForSupplierAndLegalEntity(supplierId: string, legalEntityId: string): Promise<SupplierLeEnrollment | undefined> {
    return this.repository.findBySupplier(supplierId, legalEntityId);
  }

  // The account fields each bank account must keep because a legal entity pays it by a method that needs them, by account
  async findFieldsRequiredForPayment(bankAccountIds: string[]): Promise<Map<string, PaymentAccountField[]>> {
    const required = new Map<string, PaymentAccountField[]>();
    if (bankAccountIds.length === 0) return required;
    for (const { bankAccountId, paymentMethod } of await this.repository.findMethodsPayingInto(bankAccountIds)) {
      const fields = new Set([...(required.get(bankAccountId) ?? []), ...fieldsRequiredBy(paymentMethod)]);
      required.set(bankAccountId, [...fields]);
    }
    return required;
  }

  // Rejects a bank account edit that leaves a legal entity's preferred method unable to pay into it: a field the method
  // pays to cleared, or the account moved to a country or currency the method does not clear in
  async assertStillPayable(bankAccountId: string, account: PaymentAccount): Promise<void> {
    const methods = (await this.repository.findMethodsPayingInto([bankAccountId])).map((row) => row.paymentMethod);
    const blocked = methods.flatMap((method) => {
      const field = fieldBlocking(method, account);
      return field ? [{ method, field }] : [];
    });
    if (blocked.length === 0) return;
    const labels = [...new Set(blocked.map(({ method }) => paymentMethodLabel(method)))].join(', ');
    const fields = [...new Set(blocked.map(({ field }) => field))];
    throw new ConflictException({
      label: 'Account In Use',
      detail: `This account is preferred by ${pluralize('legal entity', blocked.length, true)} paying by ${labels}; keep it payable that way or change their preferred payment first.`,
      errors: fields.map((field) => ({
        field,
        message:
          field === 'countryCode' || field === 'currencyCode'
            ? "Preferred method can't pay here"
            : 'Needed for preferred payments',
      })),
    });
  }

  // Rejects removing a bank account a legal entity pays by a preferred method
  async assertNotPaidByMethod(bankAccountId: string): Promise<void> {
    const uses = (await this.repository.findMethodsPayingInto([bankAccountId])).length;
    if (uses === 0) return;
    throw new ConflictException({
      label: 'Account In Use',
      detail: `This account is preferred by ${pluralize('legal entity', uses, true)} with a payment method; change their preferred payment first.`,
    });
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
    return { success: true, message: `Supplier "${record.supplierCode}" removed from this legal entity.` };
  }

  // Loads the supplier's record at the request's legal entity, or at the one named, throwing when it is not enrolled
  private async findBySupplierOrThrow(
    supplierId: string,
    legalEntityId?: string,
  ): Promise<SupplierLeEnrollmentOfSupplier> {
    const record = await this.repository.findBySupplier(supplierId, legalEntityId);
    if (!record) throw new NotFoundException('Supplier is not enrolled in this legal entity.');
    return record;
  }

  // Loads a supplier of the organization, throwing when it does not exist
  private async findSupplierOrThrow(supplierId: string): Promise<Supplier> {
    const supplier = await this.repository.findSupplier(supplierId);
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  // Returns the default payment term a supplier's record keeps: a published one for an outside supplier, none for one of
  // our own sites, whose invoices come from its own billing and are never entered
  private async defaultPaymentTermOf(
    supplyingSiteId: string | null,
    paymentTermId: string | undefined,
  ): Promise<string | null> {
    if (supplyingSiteId === null) {
      if (paymentTermId === undefined) {
        throw new BadRequestException({
          label: 'Payment Term Required',
          detail: "Pick the payment term of the supplier's invoices that follow no purchase order.",
          errors: [{ field: 'defaultPaymentTermId', message: 'Default payment term is required' }],
        });
      }
      await this.assertPaymentTermUsable(paymentTermId);
      return paymentTermId;
    }
    if (paymentTermId === undefined) return null;
    throw new BadRequestException({
      label: 'One of Our Own Sites',
      detail: 'This supplier is one of our sites: no invoice of it is entered, so it takes no default payment term.',
      errors: [{ field: 'defaultPaymentTermId', message: 'Leave out for one of our own sites' }],
    });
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

  // Rejects a preferred bank account that is not the supplier's, a method without an account, and a method that cannot
  // pay into the account; the method itself is optional
  private async assertPreferredPaymentUsable(
    bankAccountId: string | null,
    paymentMethod: string | null,
    partyId: string,
  ): Promise<void> {
    if (!bankAccountId) {
      if (!paymentMethod) return;
      throw new BadRequestException({
        label: 'Bank Account Required',
        detail: 'A preferred payment method needs a preferred bank account to pay into.',
        errors: [{ field: 'preferredBankAccountId', message: 'Choose the bank account first' }],
      });
    }
    const account = await this.repository.findPaymentAccountOfParty(bankAccountId, partyId);
    if (!account) {
      throw new BadRequestException({
        label: 'Invalid Bank Account',
        detail: 'The selected bank account does not belong to this supplier.',
        errors: [{ field: 'preferredBankAccountId', message: "Not this supplier's account" }],
      });
    }
    if (!paymentMethod) return;
    if (!canPayWith(paymentMethod, account)) {
      throw new BadRequestException({
        label: 'Invalid Payment Method',
        detail: `That method cannot pay into a ${account.currencyCode} account in ${account.countryCode}.`,
        errors: [{ field: 'preferredPaymentMethod', message: 'Not available for this account' }],
      });
    }
  }
}
