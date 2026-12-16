import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import {
  currentPurchasingOrgId,
  inventoryItemSourcingRules,
  type PartyType,
  parties,
  partyAddresses,
  partyAddressLine,
  partyCommunications,
  partyRelationships,
  paymentTerms,
  purchaseOrders,
  type SupplierPoEnrollment,
  supplierItemPrices,
  supplierItems,
  supplierPoEnrollmentActive,
  supplierPoEnrollmentPurchasingBlocked,
  supplierPoEnrollments,
  supplierQuotations,
  suppliers,
} from '@/db/schema';

const orderRel = alias(partyRelationships, 'spo_order_rel');
const orderParty = alias(parties, 'spo_order_party');
const orderEmail = alias(partyCommunications, 'spo_order_email');
const orderPhone = alias(partyCommunications, 'spo_order_phone');
const orderAddress = alias(partyAddresses, 'spo_order_address');

export type SupplierPoEnrollmentRecord = SupplierPoEnrollment & {
  supplierCode: string;
  supplyingSiteId: string | null;
  partyId: string;
  partyName: string;
  partyType: PartyType;
  isSupplierActive: boolean;
  supplierPurchasingBlocked: boolean;
  paymentTermName: string | null;
  orderContactLabel: string | null;
  orderContactName: string | null;
  orderEmail: string | null;
  orderPhone: string | null;
  orderAddress: Address | null;
};

export type SupplierPoEnrollmentSupplier = { supplyingSiteId: string | null };

export type SupplierPoEnrollmentOfSupplier = SupplierPoEnrollment & {
  supplierCode: string;
  supplyingSiteId: string | null;
};

export type SupplierPoEnrollmentReferences = { purchaseOrders: number; prices: number };

export type SupplierPoEnrollmentCounts = {
  itemCount: number;
  priceCount: number;
  sourcingRuleCount: number;
  quotationCount: number;
};

@Injectable()
export class SupplierPoEnrollmentsDomainRepository extends PrimaryBaseRepository<typeof supplierPoEnrollments> {
  constructor(database: PrimaryDatabaseService) {
    super(database, supplierPoEnrollments);
  }

  // Returns the workspace purchasing org's supplier records with their supplier, party, term and order contacts
  findForTable(options: {
    where?: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: SupplierPoEnrollmentRecord[]; count: number }> {
    return this.findAllAndCount<SupplierPoEnrollmentRecord>({
      select: this.recordSelection(),
      joins: this.recordJoins(),
      where: and(eq(supplierPoEnrollments.purchasingOrganizationId, currentPurchasingOrgId()), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns one page of a supplier's records in the purchasing orgs the workspace reads, with their terms' names
  findForSupplierTable(
    supplierId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: SupplierPoEnrollmentRecord[]; count: number }> {
    return this.findAllAndCount<SupplierPoEnrollmentRecord>({
      select: this.recordSelection(),
      joins: this.recordJoins(),
      where: and(eq(supplierPoEnrollments.supplierId, supplierId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Counts what the workspace purchasing org's page of a supplier lists, one per tab, throwing when the supplier is not
  // enrolled in it
  async findCountsOrThrow(supplierId: string): Promise<SupplierPoEnrollmentCounts> {
    const [counts] = await this.db
      .select(this.counts(supplierId))
      .from(supplierPoEnrollments)
      .where(this.ofSupplier(supplierId))
      .limit(1);
    if (!counts) throw new NotFoundException('The supplier is not enrolled in this purchasing organization.');
    return counts;
  }

  // Loads the workspace purchasing org's record of a supplier with its names
  async findDetail(supplierId: string): Promise<SupplierPoEnrollmentRecord | undefined> {
    const { result } = await this.findAllAndCount<SupplierPoEnrollmentRecord>({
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
  findAllForSupplier(supplierId: string): Promise<SupplierPoEnrollmentRecord[]> {
    return this.findAllWithSelect<SupplierPoEnrollmentRecord>({
      select: this.recordSelection(),
      joins: this.recordJoins(),
      where: eq(supplierPoEnrollments.supplierId, supplierId),
      orderBy: [asc(supplierPoEnrollments.purchasingOrganizationId)],
    });
  }

  // The purchasing orgs a supplier is enrolled in, every one the workspace reads
  async findPurchasingOrgIds(supplierId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: supplierPoEnrollments.purchasingOrganizationId })
      .from(supplierPoEnrollments)
      .where(eq(supplierPoEnrollments.supplierId, supplierId));
    return rows.map((row) => row.id);
  }

  // Loads a supplier's record in the workspace's purchasing org, or in the one the organization names, with its code
  async findBySupplier(
    supplierId: string,
    purchasingOrganizationId?: string,
  ): Promise<SupplierPoEnrollmentOfSupplier | undefined> {
    const [row] = await this.db
      .select({
        ...getColumns(supplierPoEnrollments),
        supplierCode: suppliers.code,
        supplyingSiteId: suppliers.supplyingSiteId,
      })
      .from(supplierPoEnrollments)
      .innerJoin(suppliers, eq(suppliers.id, supplierPoEnrollments.supplierId))
      .where(this.ofSupplier(supplierId, purchasingOrganizationId))
      .limit(1);
    return row;
  }

  // Loads the supplier with the site it supplies from when it is one of ours
  async findSupplier(supplierId: string): Promise<SupplierPoEnrollmentSupplier | undefined> {
    const [row] = await this.db
      .select({ supplyingSiteId: suppliers.supplyingSiteId })
      .from(suppliers)
      .where(eq(suppliers.id, supplierId))
      .limit(1);
    return row;
  }

  // Counts the workspace purchasing org's purchase orders and prices that still name the supplier
  async countReferences(supplierId: string): Promise<SupplierPoEnrollmentReferences> {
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

  // One count per tab of the purchasing org's page of a supplier, each on its table's base condition: the supplier's
  // items, its prices and quotations in the purchasing org, and its sourcing rules at the purchasing org's sites
  private counts(supplierId: string) {
    const purchasingOrgId = currentPurchasingOrgId();
    const itemsOfSupplier = this.db
      .select({ id: supplierItems.id })
      .from(supplierItems)
      .where(eq(supplierItems.supplierId, supplierId));
    return {
      itemCount: this.db.$count(supplierItems, eq(supplierItems.supplierId, supplierId)),
      priceCount: this.db.$count(
        supplierItemPrices,
        and(
          eq(supplierItemPrices.purchasingOrganizationId, purchasingOrgId),
          inArray(supplierItemPrices.supplierItemId, itemsOfSupplier),
        ),
      ),
      // The sites' sourcing rules naming the supplier; the purchasing org reads those of its own sites
      sourcingRuleCount: this.db.$count(
        inventoryItemSourcingRules,
        eq(inventoryItemSourcingRules.supplierId, supplierId),
      ),
      quotationCount: this.db.$count(
        supplierQuotations,
        and(
          eq(supplierQuotations.purchasingOrganizationId, purchasingOrgId),
          eq(supplierQuotations.supplierId, supplierId),
        ),
      ),
    };
  }

  // Matches a supplier's record in the workspace's purchasing org, or in the one named
  private ofSupplier(supplierId: string, purchasingOrganizationId?: string): SQL {
    return and(
      eq(supplierPoEnrollments.supplierId, supplierId),
      eq(supplierPoEnrollments.purchasingOrganizationId, purchasingOrganizationId ?? currentPurchasingOrgId()),
    ) as SQL;
  }

  // Selects a record with its supplier (and the site it is, for an internal supplier), party, payment term (none for a
  // stock transfer), order contact names and order address on one line; its active flag and purchasing block are the
  // organization's and the purchasing org's together
  private recordSelection() {
    return {
      ...getColumns(supplierPoEnrollments),
      isActive: supplierPoEnrollmentActive,
      purchasingBlocked: supplierPoEnrollmentPurchasingBlocked,
      supplierCode: suppliers.code,
      supplyingSiteId: suppliers.supplyingSiteId,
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
      orderAddress: orderAddress.address,
    };
  }

  // Joins every record's supplier and party, and its payment term (none for a stock transfer) and optional order contact,
  // email, phone and address
  private recordJoins(): RepositoryJoin[] {
    return [
      { table: suppliers, on: eq(suppliers.id, supplierPoEnrollments.supplierId), type: 'inner' },
      { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
      { table: paymentTerms, on: eq(paymentTerms.id, supplierPoEnrollments.paymentTermId) },
      { table: orderRel, on: eq(orderRel.id, supplierPoEnrollments.orderRelationshipId) },
      { table: orderParty, on: eq(orderParty.id, supplierPoEnrollments.orderPersonPartyId) },
      { table: orderEmail, on: eq(orderEmail.id, supplierPoEnrollments.orderEmailCommunicationId) },
      { table: orderPhone, on: eq(orderPhone.id, supplierPoEnrollments.orderPhoneCommunicationId) },
      { table: orderAddress, on: eq(orderAddress.id, supplierPoEnrollments.orderAddressId) },
    ];
  }
}
