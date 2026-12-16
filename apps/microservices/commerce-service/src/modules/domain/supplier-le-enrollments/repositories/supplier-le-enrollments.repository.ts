import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray, isNotNull, type SQL } from '@vritti/api-sdk/drizzle-orm';
import {
  currentLegalEntityId,
  type PartyType,
  parties,
  partyBankAccounts,
  paymentTerms,
  type Supplier,
  type SupplierLeEnrollment,
  supplierBilling,
  supplierLeEnrollmentActive,
  supplierLeEnrollmentPaymentBlocked,
  supplierLeEnrollmentPostingBlocked,
  supplierLeEnrollments,
  supplierPoEnrollmentIds,
  suppliers,
} from '@/db/schema';
import type { PaymentAccount } from '../payment-methods';

export type SupplierLeEnrollmentRow = SupplierLeEnrollment & {
  supplierCode: string;
  supplyingSiteId: string | null;
  partyId: string;
  partyName: string;
  partyType: PartyType;
  supplierIsActive: boolean;
  supplierPurchasingBlocked: boolean;
  supplierPostingBlocked: boolean;
  defaultPaymentTermName: string;
  bankAccountName: string | null;
  bankName: string | null;
  purchasingOrganizationIds: string[];
};

export type SupplierLeEnrollmentOfSupplier = SupplierLeEnrollment & { supplierCode: string; supplierPartyId: string };

// The supplier, its party, its default term and its pay-to account beside each LE record
const rowJoins: RepositoryJoin[] = [
  { table: suppliers, on: eq(suppliers.id, supplierLeEnrollments.supplierId), type: 'inner' },
  { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
  { table: paymentTerms, on: eq(paymentTerms.id, supplierLeEnrollments.defaultPaymentTermId), type: 'inner' },
  { table: partyBankAccounts, on: eq(partyBankAccounts.id, supplierLeEnrollments.preferredBankAccountId) },
];

// Its active flag and blocks are the organization's and the legal entity's together
const rowSelect = {
  ...getColumns(supplierLeEnrollments),
  isActive: supplierLeEnrollmentActive,
  postingBlocked: supplierLeEnrollmentPostingBlocked,
  paymentBlocked: supplierLeEnrollmentPaymentBlocked,
  supplierCode: suppliers.code,
  supplyingSiteId: suppliers.supplyingSiteId,
  partyId: suppliers.partyId,
  partyName: parties.displayName,
  partyType: parties.partyType,
  supplierIsActive: suppliers.isActive,
  supplierPurchasingBlocked: suppliers.purchasingBlocked,
  supplierPostingBlocked: suppliers.postingBlocked,
  defaultPaymentTermName: paymentTerms.name,
  bankAccountName: partyBankAccounts.accountName,
  bankName: partyBankAccounts.bankName,
  purchasingOrganizationIds: supplierPoEnrollmentIds(suppliers.id),
};

@Injectable()
export class SupplierLeEnrollmentsDomainRepository extends PrimaryBaseRepository<typeof supplierLeEnrollments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierLeEnrollments);
  }

  // Returns the request LE's supplier records joined with their supplier, party, term and account, plus the total
  findForTable(options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number }): Promise<{
    result: SupplierLeEnrollmentRow[];
    count: number;
  }> {
    return this.findAllAndCount<SupplierLeEnrollmentRow>({
      select: rowSelect,
      joins: rowJoins,
      where: and(eq(supplierLeEnrollments.legalEntityId, currentLegalEntityId()), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns one page of a supplier's records in the legal entities the workspace reads, with their term and account
  findForSupplierTable(
    supplierId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierLeEnrollmentRow[]; count: number }> {
    return this.findAllAndCount<SupplierLeEnrollmentRow>({
      select: rowSelect,
      joins: rowJoins,
      where: and(eq(supplierLeEnrollments.supplierId, supplierId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // The legal entities a supplier is enrolled in, every one the workspace reads
  async findLegalEntityIds(supplierId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: supplierLeEnrollments.legalEntityId })
      .from(supplierLeEnrollments)
      .where(eq(supplierLeEnrollments.supplierId, supplierId));
    return rows.map((row) => row.id);
  }

  // Loads the supplier's record at a legal entity (the request's when none is named) with its joins
  async findRow(supplierId: string, legalEntityId?: string): Promise<SupplierLeEnrollmentRow | undefined> {
    const { result } = await this.findAllAndCount<SupplierLeEnrollmentRow>({
      select: rowSelect,
      joins: rowJoins,
      where: this.ofSupplier(supplierId, legalEntityId),
      limit: 1,
    });
    return result[0];
  }

  // Loads the supplier's record at a legal entity (the request's when none is named) with the supplier's code and party
  async findBySupplier(
    supplierId: string,
    legalEntityId?: string,
  ): Promise<SupplierLeEnrollmentOfSupplier | undefined> {
    const [row] = await this.db
      .select({
        ...getColumns(supplierLeEnrollments),
        supplierCode: suppliers.code,
        supplierPartyId: suppliers.partyId,
      })
      .from(supplierLeEnrollments)
      .innerJoin(suppliers, eq(suppliers.id, supplierLeEnrollments.supplierId))
      .where(this.ofSupplier(supplierId, legalEntityId))
      .limit(1);
    return row;
  }

  // The legal entity whose party an internal supplier is, or null for a supplier that isn't one of our sites
  async findInternalLegalEntityId(supplierId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ legalEntityId: parties.legalEntityId })
      .from(suppliers)
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(and(eq(suppliers.id, supplierId), isNotNull(suppliers.supplyingSiteId)))
      .limit(1);
    return row ? row.legalEntityId : null;
  }

  // Loads a supplier of the organization
  findSupplier(supplierId: string): Promise<Supplier | undefined> {
    return this.db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, supplierId))
      .limit(1)
      .then(([row]) => row);
  }

  // Whether the payment term is a published term of the caller's organization
  async isPaymentTermPublished(paymentTermId: string): Promise<boolean> {
    const [term] = await this.db
      .select({ isPublished: paymentTerms.isPublished })
      .from(paymentTerms)
      .where(eq(paymentTerms.id, paymentTermId))
      .limit(1);
    return term?.isPublished === true;
  }

  // Loads where one of the party's bank accounts is held — its country, currency and UPI ID — if the account is the party's
  async findPaymentAccountOfParty(bankAccountId: string, partyId: string): Promise<PaymentAccount | undefined> {
    const [row] = await this.db
      .select({
        countryCode: partyBankAccounts.countryCode,
        currencyCode: partyBankAccounts.currencyCode,
        upiId: partyBankAccounts.upiId,
      })
      .from(partyBankAccounts)
      .where(and(eq(partyBankAccounts.id, bankAccountId), eq(partyBankAccounts.partyId, partyId)))
      .limit(1);
    return row;
  }

  // The legal entities' preferred payments into the given bank accounts that name a method, one per enrollment
  async findMethodsPayingInto(bankAccountIds: string[]): Promise<{ bankAccountId: string; paymentMethod: string }[]> {
    const rows = await this.db
      .select({
        bankAccountId: supplierLeEnrollments.preferredBankAccountId,
        paymentMethod: supplierLeEnrollments.preferredPaymentMethod,
      })
      .from(supplierLeEnrollments)
      .where(
        and(
          inArray(supplierLeEnrollments.preferredBankAccountId, bankAccountIds),
          isNotNull(supplierLeEnrollments.preferredPaymentMethod),
        ),
      );
    return rows.flatMap(({ bankAccountId, paymentMethod }) =>
      bankAccountId && paymentMethod ? [{ bankAccountId, paymentMethod }] : [],
    );
  }

  // Whether the request LE holds any supplier billing of the supplier
  hasBilling(supplierId: string): Promise<boolean> {
    return this.db
      .select({ id: supplierBilling.id })
      .from(supplierBilling)
      .where(and(eq(supplierBilling.supplierId, supplierId), eq(supplierBilling.legalEntityId, currentLegalEntityId())))
      .limit(1)
      .then((rows) => rows.length > 0);
  }

  // The supplier's record at the named legal entity, else the request's
  private ofSupplier(supplierId: string, legalEntityId?: string): SQL {
    return and(
      eq(supplierLeEnrollments.supplierId, supplierId),
      eq(supplierLeEnrollments.legalEntityId, legalEntityId ?? currentLegalEntityId()),
    ) as SQL;
  }
}
