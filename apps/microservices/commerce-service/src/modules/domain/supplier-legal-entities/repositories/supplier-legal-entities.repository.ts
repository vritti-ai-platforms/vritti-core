import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, getColumns, type SQL } from '@vritti/api-sdk/drizzle-orm';
import {
  currentLegalEntityId,
  type PartyType,
  parties,
  partyBankAccounts,
  paymentTerms,
  type Supplier,
  type SupplierLegalEntity,
  supplierBilling,
  supplierLegalEntities,
  supplierPurchasingOrgIds,
  suppliers,
} from '@/db/schema';

export type SupplierLegalEntityRow = SupplierLegalEntity & {
  supplierCode: string;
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

// The supplier, its party, its default term and its pay-to account beside each LE record
const rowJoins: RepositoryJoin[] = [
  { table: suppliers, on: eq(suppliers.id, supplierLegalEntities.supplierId), type: 'inner' },
  { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
  { table: paymentTerms, on: eq(paymentTerms.id, supplierLegalEntities.defaultPaymentTermId), type: 'inner' },
  { table: partyBankAccounts, on: eq(partyBankAccounts.id, supplierLegalEntities.partyBankAccountId) },
];

const rowSelect = {
  ...getColumns(supplierLegalEntities),
  supplierCode: suppliers.code,
  partyId: suppliers.partyId,
  partyName: parties.displayName,
  partyType: parties.partyType,
  supplierIsActive: suppliers.isActive,
  supplierPurchasingBlocked: suppliers.purchasingBlocked,
  supplierPostingBlocked: suppliers.postingBlocked,
  defaultPaymentTermName: paymentTerms.name,
  bankAccountName: partyBankAccounts.accountName,
  bankName: partyBankAccounts.bankName,
  purchasingOrganizationIds: supplierPurchasingOrgIds(suppliers.id),
};

@Injectable()
export class SupplierLegalEntitiesDomainRepository extends PrimaryBaseRepository<typeof supplierLegalEntities> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierLegalEntities);
  }

  // Returns the request LE's supplier records joined with their supplier, party, term and account, plus the total
  findForTable(options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number }): Promise<{
    result: SupplierLegalEntityRow[];
    count: number;
  }> {
    return this.findAllAndCount<SupplierLegalEntityRow>({
      select: rowSelect,
      joins: rowJoins,
      where: and(eq(supplierLegalEntities.legalEntityId, currentLegalEntityId()), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns one page of a supplier's records in the legal entities the workspace reads, with their term and account
  findForSupplierTable(
    supplierId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierLegalEntityRow[]; count: number }> {
    return this.findAllAndCount<SupplierLegalEntityRow>({
      select: rowSelect,
      joins: rowJoins,
      where: and(eq(supplierLegalEntities.supplierId, supplierId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // The legal entities a supplier is extended to, every one the workspace reads
  async findLegalEntityIds(supplierId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: supplierLegalEntities.legalEntityId })
      .from(supplierLegalEntities)
      .where(eq(supplierLegalEntities.supplierId, supplierId));
    return rows.map((row) => row.id);
  }

  // Loads the supplier's record at a legal entity (the request's when none is named) with its joins
  async findRow(supplierId: string, legalEntityId?: string): Promise<SupplierLegalEntityRow | undefined> {
    const { result } = await this.findAllAndCount<SupplierLegalEntityRow>({
      select: rowSelect,
      joins: rowJoins,
      where: this.ofSupplier(supplierId, legalEntityId),
      limit: 1,
    });
    return result[0];
  }

  // Loads the supplier's record at a legal entity (the request's when none is named)
  async findBySupplier(supplierId: string, legalEntityId?: string): Promise<SupplierLegalEntity | undefined> {
    const [row] = await this.findAllWithSelect<SupplierLegalEntity>({
      where: this.ofSupplier(supplierId, legalEntityId),
    });
    return row;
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

  // Whether the bank account belongs to the party
  async isBankAccountOfParty(bankAccountId: string, partyId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: partyBankAccounts.id })
      .from(partyBankAccounts)
      .where(and(eq(partyBankAccounts.id, bankAccountId), eq(partyBankAccounts.partyId, partyId)))
      .limit(1);
    return row !== undefined;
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
      eq(supplierLegalEntities.supplierId, supplierId),
      eq(supplierLegalEntities.legalEntityId, legalEntityId ?? currentLegalEntityId()),
    ) as SQL;
  }
}
