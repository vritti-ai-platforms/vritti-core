import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  currentPurchasingOrgId,
  type PartyType,
  parties,
  partyCommunications,
  partyRelationships,
  paymentTerms,
  purchaseOrders,
  type SupplierPurchasingOrg,
  supplierItemPrices,
  supplierItems,
  supplierPurchasingOrgs,
  suppliers,
} from '@/db/schema';

const orderRel = alias(partyRelationships, 'spo_order_rel');
const orderParty = alias(parties, 'spo_order_party');
const orderEmail = alias(partyCommunications, 'spo_order_email');
const orderPhone = alias(partyCommunications, 'spo_order_phone');

export type SupplierPurchasingOrgRecord = SupplierPurchasingOrg & {
  supplierCode: string;
  partyId: string;
  partyName: string;
  partyType: PartyType;
  isSupplierActive: boolean;
  supplierPurchasingBlocked: boolean;
  paymentTermName: string;
  orderContactLabel: string | null;
  orderContactName: string | null;
  orderEmail: string | null;
  orderPhone: string | null;
};

export type SupplierPurchasingOrgReferences = { purchaseOrders: number; prices: number };

@Injectable()
export class SupplierPurchasingOrgsDomainRepository extends PrimaryBaseRepository<typeof supplierPurchasingOrgs> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierPurchasingOrgs);
  }

  // Returns the workspace purchasing org's supplier records with their supplier, party, term and order contacts
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: SupplierPurchasingOrgRecord[]; count: number }> {
    return this.findAllAndCount<SupplierPurchasingOrgRecord>({
      select: this.recordSelection(),
      joins: this.recordJoins(),
      where: and(eq(supplierPurchasingOrgs.purchasingOrganizationId, currentPurchasingOrgId()), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns one page of a supplier's records in the purchasing orgs the workspace reads, with their terms' names
  findForSupplierTable(
    supplierId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierPurchasingOrgRecord[]; count: number }> {
    return this.findAllAndCount<SupplierPurchasingOrgRecord>({
      select: this.recordSelection(),
      joins: this.recordJoins(),
      where: and(eq(supplierPurchasingOrgs.supplierId, supplierId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Loads the workspace purchasing org's record of a supplier with its names
  async findDetail(supplierId: string): Promise<SupplierPurchasingOrgRecord | undefined> {
    const { result } = await this.findAllAndCount<SupplierPurchasingOrgRecord>({
      select: this.recordSelection(),
      joins: this.recordJoins(),
      where: this.ofSupplier(supplierId),
      orderBy: [],
      limit: 1,
    });
    return result[0];
  }

  // Returns every record of a supplier the workspace reads — an LE's, those of the purchasing orgs serving it — with its
  // names, by purchasing org
  findAllForSupplier(supplierId: string): Promise<SupplierPurchasingOrgRecord[]> {
    return this.findAllWithSelect<SupplierPurchasingOrgRecord>({
      select: this.recordSelection(),
      joins: this.recordJoins(),
      where: eq(supplierPurchasingOrgs.supplierId, supplierId),
      orderBy: [asc(supplierPurchasingOrgs.purchasingOrganizationId)],
    });
  }

  // The purchasing orgs a supplier is extended to, every one the workspace reads
  async findPurchasingOrgIds(supplierId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: supplierPurchasingOrgs.purchasingOrganizationId })
      .from(supplierPurchasingOrgs)
      .where(eq(supplierPurchasingOrgs.supplierId, supplierId));
    return rows.map((row) => row.id);
  }

  // Loads a supplier's record in the workspace's purchasing org, or in the one the organization names
  async findBySupplier(
    supplierId: string,
    purchasingOrganizationId?: string,
  ): Promise<SupplierPurchasingOrg | undefined> {
    const [row] = await this.db
      .select()
      .from(supplierPurchasingOrgs)
      .where(this.ofSupplier(supplierId, purchasingOrganizationId))
      .limit(1);
    return row;
  }

  // Returns true when the supplier exists in the organization
  async supplierExists(supplierId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(eq(suppliers.id, supplierId))
      .limit(1);
    return Boolean(row);
  }

  // Counts the workspace purchasing org's purchase orders and prices that still name the supplier
  async countReferences(supplierId: string): Promise<SupplierPurchasingOrgReferences> {
    const [row] = await this.db
      .select({
        purchaseOrders: this.db.$count(
          purchaseOrders,
          and(
            eq(purchaseOrders.supplierId, supplierId),
            eq(purchaseOrders.purchasingOrganizationId, currentPurchasingOrgId()),
          ),
        ),
        prices: this.db.$count(
          supplierItemPrices,
          and(
            inArray(
              supplierItemPrices.supplierItemId,
              this.db
                .select({ id: supplierItems.id })
                .from(supplierItems)
                .where(eq(supplierItems.supplierId, supplierId)),
            ),
            eq(supplierItemPrices.purchasingOrganizationId, currentPurchasingOrgId()),
          ),
        ),
      })
      .from(suppliers)
      .where(eq(suppliers.id, supplierId));
    return row ?? { purchaseOrders: 0, prices: 0 };
  }

  // Matches a supplier's record in the workspace's purchasing org, or in the one named
  private ofSupplier(supplierId: string, purchasingOrganizationId?: string): SQL {
    return and(
      eq(supplierPurchasingOrgs.supplierId, supplierId),
      eq(supplierPurchasingOrgs.purchasingOrganizationId, purchasingOrganizationId ?? currentPurchasingOrgId()),
    ) as SQL;
  }

  // Selects a record with its supplier, party, payment term and order contact names
  private recordSelection() {
    return {
      ...getColumns(supplierPurchasingOrgs),
      supplierCode: suppliers.code,
      partyId: suppliers.partyId,
      partyName: parties.displayName,
      partyType: parties.partyType,
      isSupplierActive: suppliers.isActive,
      supplierPurchasingBlocked: suppliers.purchasingBlocked,
      paymentTermName: paymentTerms.name,
      orderContactLabel: orderRel.jobTitle,
      orderContactName: orderParty.displayName,
      orderEmail: orderEmail.value,
      orderPhone: orderPhone.value,
    };
  }

  // Joins every record's supplier, party and payment term, and its optional order contacts
  private recordJoins(): RepositoryJoin[] {
    return [
      { table: suppliers, on: eq(suppliers.id, supplierPurchasingOrgs.supplierId), type: 'inner' },
      { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
      { table: paymentTerms, on: eq(paymentTerms.id, supplierPurchasingOrgs.paymentTermId), type: 'inner' },
      { table: orderRel, on: eq(orderRel.id, supplierPurchasingOrgs.orderRelationshipId) },
      { table: orderParty, on: eq(orderParty.id, orderRel.childPartyId) },
      { table: orderEmail, on: eq(orderEmail.id, supplierPurchasingOrgs.orderEmailCommunicationId) },
      { table: orderPhone, on: eq(orderPhone.id, supplierPurchasingOrgs.orderPhoneCommunicationId) },
    ];
  }
}
