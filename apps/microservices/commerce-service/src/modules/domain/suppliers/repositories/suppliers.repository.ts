import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq, exists, getColumns, inArray, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { computedAdditional, type SelectPageOptions, type SelectQueryResult } from '@vritti/api-sdk/select';
import {
  hasSupplierItem,
  type PartyIdentifierType,
  type PartyLicense,
  type PartyTaxRegistration,
  type PartyType,
  parties,
  partyIdentifiers,
  partyLicenses,
  partyRelationships,
  partyTaxRegistrations,
  paymentTermNames,
  purchaseOrders,
  type Supplier,
  supplierItemPrices,
  supplierItems,
  supplierLegalEntities,
  supplierPurchasingOrgField,
  supplierPurchasingOrgs,
  supplierQuotations,
  supplierSoldUoms,
  suppliers,
  TaxIdIdentifierTypes,
  taxJurisdictions,
} from '@/db/schema';

// One field of the party's tax ID — the primary active identifier of a tax-ID type — or null when it has none on record
const partyTaxIdField = <T>(column: AnyPgColumn) =>
  sql<T | null>`(
    SELECT ${column} FROM ${partyIdentifiers}
    WHERE ${partyIdentifiers.partyId} = ${suppliers.partyId}
      AND ${inArray(partyIdentifiers.idType, TaxIdIdentifierTypes)}
      AND ${partyIdentifiers.isActive} = true
    ORDER BY ${partyIdentifiers.isPrimary} DESC, ${partyIdentifiers.createdAt} ASC
    LIMIT 1
  )`;

export type SupplierRegistrationRow = PartyTaxRegistration & { jurisdictionName: string | null };

export type SupplierSelectFilters = {
  activeOnly?: boolean;
  inventoryItemId?: string;
  enrolledAtSiteId?: string;
  supplyingInventoryItemIds?: string[];
  onlySupplying?: boolean;
};

export type SupplierWithParty = Supplier & { partyName: string };

export type SupplierDetailRow = SupplierWithParty & {
  partyType: PartyType;
  partyTaxId: string | null;
  partyTaxIdType: PartyIdentifierType | null;
  registrations: SupplierRegistrationRow[];
  licenses: PartyLicense[];
  purchasingOrgCount: number;
  legalEntityCount: number;
  itemCount: number;
};

export type SupplierCounts = {
  itemCount: number;
  personCount: number;
  purchasingOrgCount: number;
  legalEntityCount: number;
};

@Injectable()
export class SuppliersDomainRepository extends PrimaryBaseRepository<typeof suppliers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, suppliers);
  }

  // Supplier options by the picker's filters, with the supplier's currencies, purchasing block and default payment term
  findForSelectOptions(query: SelectPageOptions, filters: SupplierSelectFilters): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...this.supplierSelect(query, filters),
      additionals: { allowed: this.supplierFields(filters) },
    });
  }

  // Supplier options for an item: the plain fields plus the units each supplier sells the item in, and its price today
  // once the service computes it
  findForPricedSelectOptions(
    query: SelectPageOptions,
    filters: SupplierSelectFilters & { pricedItemId: string },
  ): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...this.supplierSelect(query, filters),
      additionals: {
        allowed: {
          ...this.supplierFields(filters),
          soldUomIds: {
            value: sql<string[] | null>`${supplierSoldUoms.soldUomIds}`,
            join: {
              table: supplierSoldUoms,
              on: and(
                eq(supplierSoldUoms.soldSupplierId, suppliers.id),
                eq(supplierSoldUoms.soldInventoryItemId, filters.pricedItemId),
              ) as SQL,
            },
          },
          itemPrice: computedAdditional<object | null>(),
        },
      },
    });
  }

  // What every supplier picker lists by: the supplier's id, party name and currency, narrowed by the picker's filters
  private supplierSelect(query: SelectPageOptions, filters: SupplierSelectFilters) {
    return {
      ...query,
      value: { default: 'id', allowed: { id: suppliers.id } },
      label: { default: 'displayName', allowed: { displayName: parties.displayName } },
      description: {
        default: null,
        allowed: {
          code: suppliers.code,
          currencyCode: supplierPurchasingOrgField<string | null>(supplierPurchasingOrgs.currencyCode, suppliers.id),
        },
      },
      joins: [{ table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' as const }],
      conditions: this.supplierConditions(filters),
      searchKeys: ['displayName', 'code'],
      orderBy: { default: 'displayName', allowed: { displayName: parties.displayName, code: suppliers.code } },
    };
  }

  // The fields every supplier picker may return
  private supplierFields(filters: SupplierSelectFilters) {
    const supplies = this.suppliesAnyItem(filters);
    return {
      code: suppliers.code,
      partyId: suppliers.partyId,
      currencyCode: supplierPurchasingOrgField<string | null>(supplierPurchasingOrgs.currencyCode, suppliers.id),
      currencyCodes: supplierPurchasingOrgField<string[] | null>(supplierPurchasingOrgs.currencyCodes, suppliers.id),
      purchasingBlocked: suppliers.purchasingBlocked,
      paymentTermName: {
        value: sql<string | null>`${paymentTermNames.paymentTermName}`,
        join: {
          table: paymentTermNames,
          on: eq(
            paymentTermNames.paymentTermNameId,
            supplierPurchasingOrgField<string>(supplierPurchasingOrgs.paymentTermId, suppliers.id),
          ),
        },
      },
      suppliesItem: supplies ? sql<boolean>`${supplies}` : sql<boolean>`false`,
    };
  }

  // activeOnly drops inactive suppliers, inventoryItemId keeps those supplying the item, enrolledAtSiteId those orderable
  // at the site, and onlySupplying those set up for any of supplyingInventoryItemIds
  private supplierConditions(filters: SupplierSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.activeOnly) conditions.push(eq(suppliers.isActive, true));
    if (filters.enrolledAtSiteId) {
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(supplierPurchasingOrgs)
            .where(
              and(
                eq(supplierPurchasingOrgs.supplierId, suppliers.id),
                eq(supplierPurchasingOrgs.isActive, true),
                eq(supplierPurchasingOrgs.purchasingBlocked, false),
              ),
            ),
        ),
      );
    }
    if (filters.inventoryItemId) {
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(supplierItems)
            .where(
              and(
                eq(supplierItems.supplierId, suppliers.id),
                eq(supplierItems.inventoryItemId, filters.inventoryItemId),
              ),
            ),
        ),
      );
    }
    const supplies = this.suppliesAnyItem(filters);
    if (supplies && filters.onlySupplying) conditions.push(supplies);
    return conditions;
  }

  // Whether the supplier was set up for any of the picker's items, at a site only
  private suppliesAnyItem(filters: SupplierSelectFilters): SQL | undefined {
    return filters.supplyingInventoryItemIds?.length && filters.enrolledAtSiteId
      ? hasSupplierItem(suppliers.id, filters.supplyingInventoryItemIds)
      : undefined;
  }

  // Returns paginated suppliers joined with their party display name, plus total count
  findAllWithParty(options?: { where?: SQL; orderBy?: SQL[]; limit?: number; offset?: number }): Promise<{
    result: SupplierWithParty[];
    count: number;
  }> {
    return this.findAllAndCount<SupplierWithParty>({
      select: { ...getColumns(suppliers), partyName: parties.displayName },
      joins: [{ table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' }],
      where: options?.where,
      orderBy: options?.orderBy,
      limit: options?.limit,
      offset: options?.offset,
    });
  }

  // Loads a supplier by id joined with its party display name
  async findByIdWithParty(id: string): Promise<SupplierWithParty | undefined> {
    const { result } = await this.findAllWithParty({ where: eq(suppliers.id, id), limit: 1, offset: 0 });
    return result[0];
  }

  // Loads a supplier with party name, the party's registrations (with their jurisdiction) and licenses, and its enrollment and item counts
  async findDetail(id: string): Promise<SupplierDetailRow | undefined> {
    const [row] = await this.db
      .select({
        ...getColumns(suppliers),
        partyName: parties.displayName,
        partyType: parties.partyType,
        partyTaxId: partyTaxIdField<string>(partyIdentifiers.idValue),
        partyTaxIdType: partyTaxIdField<PartyIdentifierType>(partyIdentifiers.idType),
        purchasingOrgCount: this.db.$count(supplierPurchasingOrgs, eq(supplierPurchasingOrgs.supplierId, suppliers.id)),
        legalEntityCount: this.db.$count(supplierLegalEntities, eq(supplierLegalEntities.supplierId, suppliers.id)),
        itemCount: this.db.$count(supplierItems, eq(supplierItems.supplierId, suppliers.id)),
      })
      .from(suppliers)
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(eq(suppliers.id, id))
      .limit(1);
    if (!row) return undefined;

    const supplier = row as Omit<SupplierDetailRow, 'registrations' | 'licenses'>;
    const [registrations, licenses] = await Promise.all([
      this.db
        .select({ ...getColumns(partyTaxRegistrations), jurisdictionName: taxJurisdictions.name })
        .from(partyTaxRegistrations)
        .leftJoin(taxJurisdictions, eq(taxJurisdictions.id, partyTaxRegistrations.jurisdictionId))
        .where(eq(partyTaxRegistrations.partyId, supplier.partyId))
        .orderBy(desc(partyTaxRegistrations.isPrimary), asc(partyTaxRegistrations.createdAt)),
      this.db
        .select()
        .from(partyLicenses)
        .where(eq(partyLicenses.partyId, supplier.partyId))
        .orderBy(asc(partyLicenses.createdAt)),
    ]);

    return {
      ...supplier,
      registrations,
      licenses: licenses as PartyLicense[],
    };
  }

  // Counts a supplier's items, its party's people and the purchasing orgs and legal entities it is extended to, throwing
  // when it is out of reach
  async findCountsOrThrow(id: string): Promise<SupplierCounts> {
    const counts = await this.findById<SupplierCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Supplier not found.');
    return counts;
  }

  // Whether the party is already a supplier of the caller's organization
  isPartySupplier(partyId: string): Promise<boolean> {
    return this.exists(eq(suppliers.partyId, partyId));
  }

  // Whether another supplier of the caller's organization already has the code
  isCodeTaken(code: string, exceptId?: string): Promise<boolean> {
    return this.exists(and(eq(suppliers.code, code), exceptId ? ne(suppliers.id, exceptId) : undefined) as SQL);
  }

  // Counts the purchase orders, quotations and item prices that keep a supplier from being deleted
  async countReferences(id: string): Promise<{ purchaseOrders: number; quotations: number; prices: number }> {
    const count = sql<number>`count(*)::int`.mapWith(Number);
    const [[orders], [quotations], [prices]] = await Promise.all([
      this.db.select({ count }).from(purchaseOrders).where(eq(purchaseOrders.supplierId, id)),
      this.db.select({ count }).from(supplierQuotations).where(eq(supplierQuotations.supplierId, id)),
      this.db
        .select({ count })
        .from(supplierItemPrices)
        .innerJoin(supplierItems, eq(supplierItems.id, supplierItemPrices.supplierItemId))
        .where(eq(supplierItems.supplierId, id)),
    ]);
    return {
      purchaseOrders: orders?.count ?? 0,
      quotations: quotations?.count ?? 0,
      prices: prices?.count ?? 0,
    };
  }

  // Activates or deactivates suppliers by ID; returns how many changed
  async bulkSetActive(ids: string[], isActive: boolean): Promise<number> {
    const rows = await this.db
      .update(suppliers)
      .set({ isActive })
      .where(inArray(suppliers.id, ids))
      .returning({ id: suppliers.id });
    return rows.length;
  }

  // Counts the rows each of a supplier's list tabs shows: its items, the people of its party, and its purchasing org and
  // legal entity records
  private counts() {
    return {
      itemCount: this.db.$count(supplierItems, eq(supplierItems.supplierId, suppliers.id)),
      personCount: this.db.$count(partyRelationships, eq(partyRelationships.parentPartyId, suppliers.partyId)),
      purchasingOrgCount: this.db.$count(supplierPurchasingOrgs, eq(supplierPurchasingOrgs.supplierId, suppliers.id)),
      legalEntityCount: this.db.$count(supplierLegalEntities, eq(supplierLegalEntities.supplierId, suppliers.id)),
    };
  }
}
