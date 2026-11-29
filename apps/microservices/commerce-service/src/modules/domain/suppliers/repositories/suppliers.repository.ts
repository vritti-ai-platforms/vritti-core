import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  getColumns,
  inArray,
  notInArray,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { computedAdditional, type SelectPageOptions, type SelectQueryResult } from '@vritti/api-sdk/select';
import {
  hasSupplierItem,
  type PartyIdentifierType,
  type PartyLicense,
  type PartyTaxRegistration,
  type PartyType,
  PurchaseOrderStatusValues,
  parties,
  partyIdentifiers,
  partyLicenses,
  partyRelationships,
  partyTaxRegistrations,
  paymentTermNames,
  paymentTerms,
  purchaseOrders,
  type Supplier,
  supplierEnrollments,
  supplierItemPrices,
  supplierItems,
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

export type SupplierWithParty = Supplier & { partyName: string; defaultPaymentTermName: string };

export type SupplierDetailRow = SupplierWithParty & {
  partyType: PartyType;
  partyTaxId: string | null;
  partyTaxIdType: PartyIdentifierType | null;
  registrations: SupplierRegistrationRow[];
  licenses: PartyLicense[];
  enrolledSiteCount: number;
  itemCount: number;
};

export type SupplierCounts = {
  itemCount: number;
  quotationCount: number;
  personCount: number;
};

// Purchase orders that are done with and no longer hold a supplier to their currency
const FINISHED_PURCHASE_ORDER_STATUSES = [
  PurchaseOrderStatusValues.DELIVERY_COMPLETED,
  PurchaseOrderStatusValues.CANCELLED,
  PurchaseOrderStatusValues.REJECTED,
];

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
      description: { default: null, allowed: { code: suppliers.code, currencyCode: suppliers.currencyCode } },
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
      currencyCode: suppliers.currencyCode,
      currencyCodes: suppliers.currencyCodes,
      purchasingBlocked: suppliers.purchasingBlocked,
      paymentTermName: {
        value: sql<string | null>`${paymentTermNames.paymentTermName}`,
        join: {
          table: paymentTermNames,
          on: eq(paymentTermNames.paymentTermNameId, suppliers.defaultPaymentTermId),
        },
      },
      suppliesItem: supplies ? sql<boolean>`${supplies}` : sql<boolean>`false`,
    };
  }

  // activeOnly drops inactive suppliers, inventoryItemId keeps those supplying the item, enrolledAtSiteId those actively
  // enrolled at the site, and onlySupplying those set up for any of supplyingInventoryItemIds
  private supplierConditions(filters: SupplierSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.activeOnly) conditions.push(eq(suppliers.isActive, true));
    if (filters.enrolledAtSiteId) {
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(supplierEnrollments)
            .where(
              and(
                eq(supplierEnrollments.supplierId, suppliers.id),
                eq(supplierEnrollments.siteId, filters.enrolledAtSiteId),
                eq(supplierEnrollments.isActive, true),
                eq(supplierEnrollments.isSupplierActive, true),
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
      select: { ...getColumns(suppliers), partyName: parties.displayName, defaultPaymentTermName: paymentTerms.name },
      joins: [
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
        { table: paymentTerms, on: eq(paymentTerms.id, suppliers.defaultPaymentTermId), type: 'inner' },
      ],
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
        defaultPaymentTermName: paymentTerms.name,
        enrolledSiteCount: sql<number>`(
          SELECT count(*)::int FROM ${supplierEnrollments} se
          WHERE se.supplier_id = ${suppliers}.id
        )`.mapWith(Number),
        itemCount: sql<number>`(
          SELECT count(*)::int FROM ${supplierItems} si
          WHERE si.supplier_id = ${suppliers}.id
        )`.mapWith(Number),
      })
      .from(suppliers)
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .innerJoin(paymentTerms, eq(paymentTerms.id, suppliers.defaultPaymentTermId))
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

  // Counts a supplier's items, quotations and its party's people, throwing when it is out of reach
  async findCountsOrThrow(id: string): Promise<SupplierCounts> {
    const counts = await this.findById<SupplierCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Supplier not found.');
    return counts;
  }

  // Whether the payment term is a published term of the caller's organization
  async isPaymentTermPublished(id: string): Promise<boolean> {
    const [term] = await this.db
      .select({ isPublished: paymentTerms.isPublished })
      .from(paymentTerms)
      .where(eq(paymentTerms.id, id))
      .limit(1);
    return term?.isPublished === true;
  }

  // Whether the party is already a supplier of the caller's legal entity
  isPartySupplier(partyId: string): Promise<boolean> {
    return this.exists(eq(suppliers.partyId, partyId));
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

  // How many of the supplier's prices, quotations and open purchase orders are in any of the given currencies
  async countCurrencyUsage(
    id: string,
    currencyCodes: string[],
  ): Promise<{ prices: number; quotations: number; purchaseOrders: number }> {
    const count = sql<number>`count(*)::int`.mapWith(Number);
    const [[prices], [quotations], [orders]] = await Promise.all([
      this.db
        .select({ count })
        .from(supplierItemPrices)
        .innerJoin(supplierItems, eq(supplierItems.id, supplierItemPrices.supplierItemId))
        .where(and(eq(supplierItems.supplierId, id), inArray(supplierItemPrices.currencyCode, currencyCodes))),
      this.db
        .select({ count })
        .from(supplierQuotations)
        .where(and(eq(supplierQuotations.supplierId, id), inArray(supplierQuotations.currencyCode, currencyCodes))),
      this.db
        .select({ count })
        .from(purchaseOrders)
        .where(
          and(
            eq(purchaseOrders.supplierId, id),
            inArray(purchaseOrders.currencyCode, currencyCodes),
            notInArray(purchaseOrders.status, FINISHED_PURCHASE_ORDER_STATUSES),
          ),
        ),
    ]);
    return { prices: prices?.count ?? 0, quotations: quotations?.count ?? 0, purchaseOrders: orders?.count ?? 0 };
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

  // Sets the default payment term of suppliers by ID; returns how many changed
  async bulkSetDefaultPaymentTerm(ids: string[], defaultPaymentTermId: string): Promise<number> {
    const rows = await this.db
      .update(suppliers)
      .set({ defaultPaymentTermId })
      .where(inArray(suppliers.id, ids))
      .returning({ id: suppliers.id });
    return rows.length;
  }

  // Counts the rows each of a supplier's list tabs shows: its items, its quotations and the people of its party
  private counts() {
    return {
      itemCount: this.db.$count(supplierItems, eq(supplierItems.supplierId, suppliers.id)),
      quotationCount: this.db.$count(supplierQuotations, eq(supplierQuotations.supplierId, suppliers.id)),
      personCount: this.db.$count(partyRelationships, eq(partyRelationships.parentPartyId, suppliers.partyId)),
    };
  }
}
