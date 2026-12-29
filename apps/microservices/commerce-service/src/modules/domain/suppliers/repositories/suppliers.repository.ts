import type { SupplierPickerPriceSource } from '@domain/supplier-item-prices/dto/entity/supplier-picker-price-source';
import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  eq,
  exists,
  getColumns,
  inArray,
  isNotNull,
  isNull,
  ne,
  not,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { NumberKindValues, numberFormatCodes } from '@vritti/api-sdk/identifiers';
import { computedAdditional, type SelectPageOptions, type SelectQueryResult } from '@vritti/api-sdk/select';
import {
  type BilledCostCategory,
  billsDeliveryCost,
  blockedForEvery,
  hasSourcingRule,
  importConsignmentLines,
  inboundDeliveries,
  inboundDeliveryLines,
  isPreferredSupplierAt,
  otherThanSite,
  type PartyType,
  parties,
  partyIdentifiers,
  partyRelationships,
  partyTaxRegistrations,
  paymentTermNames,
  purchaseOrders,
  type Supplier,
  supplierItemPrices,
  supplierItems,
  supplierLeEnrollmentActive,
  supplierLeEnrollmentPostingBlocked,
  supplierLeEnrollments,
  supplierOfferedUomIds,
  supplierPoEnrollmentField,
  supplierPoEnrollments,
  supplierQuotations,
  suppliers,
  suppliesItem,
} from '@/db/schema';
import type { SupplyingSiteDto } from '../dto/entity/supplying-site.dto';

// The identifier types that are a tax ID in their country (PAN, EIN, …); an identifier's type is checked against its
// party's country when added, so the code alone tells
const TAX_ID_TYPES = numberFormatCodes(NumberKindValues.TAX_ID);

// One field of the party's tax ID — the primary active identifier of a tax-ID type — or null when it has none on record
const partyTaxIdField = <T>(column: AnyPgColumn) =>
  sql<T | null>`(
    SELECT ${column} FROM ${partyIdentifiers}
    WHERE ${partyIdentifiers.partyId} = ${suppliers.partyId}
      AND ${inArray(partyIdentifiers.idType, TAX_ID_TYPES)}
      AND ${partyIdentifiers.isActive} = true
    ORDER BY ${partyIdentifiers.isPrimary} DESC, ${partyIdentifiers.createdAt} ASC
    LIMIT 1
  )`;

// How a supplier stands in a purchasing org: enrolled at all, enrolled and active, or active and not blocked from
// purchasing
export const SupplierEnrollmentStandingValues = {
  ENROLLED: 'ENROLLED',
  ACTIVE: 'ACTIVE',
  ORDERABLE: 'ORDERABLE',
} as const;
export type SupplierEnrollmentStanding =
  (typeof SupplierEnrollmentStandingValues)[keyof typeof SupplierEnrollmentStandingValues];

export type SupplierSelectFilters = {
  // The legal entity of the site the picker buys for, which decides what one of our own sites offers; the request's own
  // when left out
  buyerLegalEntityId?: string;
  // The purchasing org whose terms (currencies, payment term) the options carry; a purchasing-org workspace's own when
  // none is named, else none
  purchasingOrganizationId?: string;
  activeOnly?: boolean;
  // Lists only our own sites; a supplier already picked is still found
  internalOnly?: boolean;
  // Leaves out our own sites; a supplier already picked is still found
  outsideOnly?: boolean;
  // Lists only the suppliers with this standing in the purchasing org; one already picked is still found
  enrollment?: { purchasingOrganizationId: string; standing: SupplierEnrollmentStanding };
  // Lists only who the rules of an item's site let supply at least one of these; one already picked is still found
  itemsToQuote?: { siteId: string; ruledItemIds: string[]; openItemIds: string[] }[];
  inventoryItemId?: string;
  enrolledAtSiteId?: string;
  supplyingInventoryItemIds?: string[];
  onlySupplying?: boolean;
  onlySourced?: boolean;
  // The only sites of ours that may be listed, among the outside suppliers; every one when left out
  supplyingSiteIds?: string[];
  // Lists only those who may bill this cost of an order besides its supplier; one already picked is still found
  billsCategory?: BilledCostCategory;
  // Beside them, lists the suppliers whose goods are on this import consignment
  suppliesImportId?: string;
  // Leaves out the suppliers the purchasing organization or legal entity has enrolled, active or not
  notEnrolledIn?: { purchasingOrganizationId: string } | { legalEntityId: string };
};

export type SupplierWithParty = Supplier & { partyName: string };

export type SupplierDetailRow = SupplierWithParty & {
  partyType: PartyType;
  partyTaxId: string | null;
  partyTaxIdType: string | null;
  hasSalesTaxRegistration: boolean;
  purchasingOrgCount: number;
  legalEntityCount: number;
  itemCount: number;
};

export type InternalSupplier = { id: string; code: string; siteId: string; legalEntityId: string };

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

  // Supplier options by the picker's filters, with no purchasing org's terms
  findForSelectOptions(query: SelectPageOptions, filters: SupplierSelectFilters): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...this.supplierSelect(query, filters),
      description: { default: null, allowed: { code: suppliers.code } },
      additionals: { allowed: this.supplierFields() },
    });
  }

  // Supplier options by the picker's filters, with their currencies and payment term in a purchasing org
  findForTermsSelectOptions(query: SelectPageOptions, filters: SupplierSelectFilters): Promise<SelectQueryResult> {
    return this.findForSelect({
      ...this.supplierSelect(query, filters),
      additionals: { allowed: this.supplierTermsFields(filters) },
    });
  }

  // Returns supplier options for an item: the preferred supplier first, with the units it sells
  findForPricedSelectOptions(
    query: SelectPageOptions,
    filters: SupplierSelectFilters & { pricedItemId: string },
  ): Promise<SelectQueryResult> {
    const isPreferred = filters.enrolledAtSiteId
      ? sql<boolean>`${isPreferredSupplierAt(suppliers.id, filters.enrolledAtSiteId, filters.pricedItemId)}`
      : sql<boolean>`false`;
    const supplies = this.suppliesAnyItem(filters);
    return this.findForSelect({
      ...this.supplierSelect(query, filters),
      orderBy: {
        default: 'preferredFirst',
        allowed: {
          preferredFirst: [{ by: isPreferred, direction: 'desc' as const }, parties.displayName],
          displayName: parties.displayName,
          code: suppliers.code,
        },
      },
      additionals: {
        allowed: {
          ...this.supplierTermsFields(filters),
          suppliesItem: supplies ? sql<boolean>`${supplies}` : sql<boolean>`false`,
          isPreferred,
          soldUomIds: supplierOfferedUomIds(suppliers.id, filters.pricedItemId, filters.buyerLegalEntityId),
          itemPrice: computedAdditional<object | null>({ needs: ['supplyingSiteId'] }),
          itemPriceSource: computedAdditional<SupplierPickerPriceSource>({ needs: ['supplyingSiteId'] }),
          itemPriceNote: computedAdditional<string | null>(),
          itemDeliveryCost: computedAdditional<object | null>(),
          leadTimeDays: computedAdditional<number | null>(),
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
          currencyCode: supplierPoEnrollmentField<string | null>(
            supplierPoEnrollments.currencyCode,
            suppliers.id,
            filters.purchasingOrganizationId ?? null,
          ),
        },
      },
      joins: [{ table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' as const }],
      conditions: [
        ...this.supplierConditions(filters),
        ...(query.values ? [] : this.listedConditions(filters)),
        ...(filters.billsCategory && !query.values
          ? [this.billsCost(filters.billsCategory, filters.suppliesImportId)]
          : []),
      ],
      searchKeys: ['displayName', 'code'],
      orderBy: { default: 'displayName', allowed: { displayName: parties.displayName, code: suppliers.code } },
    };
  }

  // Matches the suppliers who may bill a cost: those marked for it and, for a cost of an import, those of its goods
  private billsCost(category: BilledCostCategory, importConsignmentId: string | undefined): SQL {
    const marked = billsDeliveryCost(category);
    if (!importConsignmentId) return marked;
    const suppliesGoods = this.db
      .select({ id: importConsignmentLines.id })
      .from(importConsignmentLines)
      .innerJoin(inboundDeliveryLines, eq(inboundDeliveryLines.id, importConsignmentLines.inboundDeliveryLineId))
      .innerJoin(inboundDeliveries, eq(inboundDeliveries.id, inboundDeliveryLines.inboundDeliveryId))
      .where(
        and(
          eq(importConsignmentLines.consignmentId, importConsignmentId),
          eq(inboundDeliveries.supplierId, suppliers.id),
        ),
      );
    return or(marked, exists(suppliesGoods)) as SQL;
  }

  // The fields every supplier picker may return
  private supplierFields() {
    return {
      code: suppliers.code,
      partyId: suppliers.partyId,
      purchasingBlocked: suppliers.purchasingBlocked,
      supplyingSiteId: suppliers.supplyingSiteId,
      supplyingSite: computedAdditional<SupplyingSiteDto | null>({ needs: ['supplyingSiteId'] }),
    };
  }

  // The fields of a picker that buys in a purchasing org: the supplier's own and its terms there
  private supplierTermsFields(filters: SupplierSelectFilters) {
    const terms = filters.purchasingOrganizationId ?? null;
    const blockedThere = supplierPoEnrollmentField<boolean | null>(
      supplierPoEnrollments.purchasingBlocked,
      suppliers.id,
      terms,
    );
    return {
      ...this.supplierFields(),
      currencyCode: supplierPoEnrollmentField<string | null>(supplierPoEnrollments.currencyCode, suppliers.id, terms),
      currencyCodes: supplierPoEnrollmentField<string[] | null>(
        supplierPoEnrollments.currencyCodes,
        suppliers.id,
        terms,
      ),
      purchasingBlocked: sql<boolean>`${suppliers.purchasingBlocked} or coalesce(${blockedThere}, false)`,
      paymentTermName: {
        value: sql<string | null>`${paymentTermNames.paymentTermName}`,
        join: {
          table: paymentTermNames,
          on: eq(
            paymentTermNames.paymentTermNameId,
            supplierPoEnrollmentField<string>(supplierPoEnrollments.paymentTermId, suppliers.id, terms),
          ),
        },
      },
    };
  }

  // Builds the conditions a supplier must meet to be listed, which one already picked need not: ours or outside, its
  // standing in the purchasing org, and what the rules let it quote
  private listedConditions(filters: SupplierSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.internalOnly) conditions.push(isNotNull(suppliers.supplyingSiteId));
    if (filters.outsideOnly) conditions.push(isNull(suppliers.supplyingSiteId));
    if (filters.enrollment) {
      const { standing, purchasingOrganizationId } = filters.enrollment;
      conditions.push(...this.standingConditions(standing, purchasingOrganizationId));
    }
    if (filters.itemsToQuote) {
      const quotable = filters.itemsToQuote.flatMap(({ siteId, ruledItemIds, openItemIds }) => [
        ...ruledItemIds.map((itemId) => hasSourcingRule(suppliers.id, siteId, [itemId])),
        ...(openItemIds.length > 0 ? [not(blockedForEvery(suppliers.id, siteId, openItemIds))] : []),
      ]);
      conditions.push(or(...quotable) ?? sql`false`);
    }
    return conditions;
  }

  // Builds what a standing in a purchasing org asks of the supplier and of its enrollment there
  private standingConditions(standing: SupplierEnrollmentStanding, purchasingOrganizationId: string): SQL[] {
    const orderable = standing === SupplierEnrollmentStandingValues.ORDERABLE;
    const active = orderable || standing === SupplierEnrollmentStandingValues.ACTIVE;
    const enrolled = this.db
      .select({ one: sql`1` })
      .from(supplierPoEnrollments)
      .where(
        and(
          eq(supplierPoEnrollments.supplierId, suppliers.id),
          eq(supplierPoEnrollments.purchasingOrganizationId, purchasingOrganizationId),
          active ? eq(supplierPoEnrollments.isActive, true) : undefined,
          orderable ? eq(supplierPoEnrollments.purchasingBlocked, false) : undefined,
        ),
      );
    return [
      exists(enrolled),
      ...(active ? [eq(suppliers.isActive, true)] : []),
      ...(orderable ? [eq(suppliers.purchasingBlocked, false)] : []),
    ];
  }

  // Builds the picker's conditions: active, supplying the items, orderable at the site and not the site itself, allowed
  // by its rules
  private supplierConditions(filters: SupplierSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.activeOnly) conditions.push(eq(suppliers.isActive, true));
    if (filters.supplyingSiteIds) {
      conditions.push(
        or(isNull(suppliers.supplyingSiteId), inArray(suppliers.supplyingSiteId, filters.supplyingSiteIds)) as SQL,
      );
    }
    if (filters.notEnrolledIn) {
      const enrolled =
        'purchasingOrganizationId' in filters.notEnrolledIn
          ? this.db
              .select({ one: sql`1` })
              .from(supplierPoEnrollments)
              .where(
                and(
                  eq(supplierPoEnrollments.supplierId, suppliers.id),
                  eq(supplierPoEnrollments.purchasingOrganizationId, filters.notEnrolledIn.purchasingOrganizationId),
                ),
              )
          : this.db
              .select({ one: sql`1` })
              .from(supplierLeEnrollments)
              .where(
                and(
                  eq(supplierLeEnrollments.supplierId, suppliers.id),
                  eq(supplierLeEnrollments.legalEntityId, filters.notEnrolledIn.legalEntityId),
                ),
              );
      conditions.push(not(exists(enrolled)));
    }
    if (filters.enrolledAtSiteId) {
      conditions.push(otherThanSite(filters.enrolledAtSiteId));
      conditions.push(
        exists(
          this.db
            .select({ one: sql`1` })
            .from(supplierPoEnrollments)
            .where(
              and(
                eq(supplierPoEnrollments.supplierId, suppliers.id),
                eq(supplierPoEnrollments.isActive, true),
                eq(supplierPoEnrollments.purchasingBlocked, false),
              ),
            ),
        ),
      );
    }
    if (filters.inventoryItemId) {
      conditions.push(suppliesItem(suppliers.id, filters.inventoryItemId, filters.buyerLegalEntityId));
    }
    const supplies = this.suppliesAnyItem(filters);
    if (supplies && filters.onlySupplying) conditions.push(supplies);
    const itemIds = filters.supplyingInventoryItemIds ?? [];
    if (filters.enrolledAtSiteId && itemIds.length > 0) {
      conditions.push(not(blockedForEvery(suppliers.id, filters.enrolledAtSiteId, itemIds)));
      if (filters.onlySourced) conditions.push(hasSourcingRule(suppliers.id, filters.enrolledAtSiteId, itemIds));
    }
    return conditions;
  }

  // Whether the supplier offers any of the picker's items, at a site only
  private suppliesAnyItem(filters: SupplierSelectFilters): SQL | undefined {
    return filters.supplyingInventoryItemIds?.length && filters.enrolledAtSiteId
      ? suppliesItem(suppliers.id, filters.supplyingInventoryItemIds, filters.buyerLegalEntityId)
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

  // Loads a supplier with its party's name, type and tax ID, whether the party holds an active tax registration,
  // and its purchasing org, legal entity and item counts
  async findDetail(id: string): Promise<SupplierDetailRow | undefined> {
    const [row] = await this.db
      .select({
        ...getColumns(suppliers),
        partyName: parties.displayName,
        partyType: parties.partyType,
        partyTaxId: partyTaxIdField<string>(partyIdentifiers.idValue),
        partyTaxIdType: partyTaxIdField<string>(partyIdentifiers.idType),
        hasSalesTaxRegistration: sql<boolean>`${exists(
          this.db
            .select({ one: sql`1` })
            .from(partyTaxRegistrations)
            .where(and(eq(partyTaxRegistrations.partyId, suppliers.partyId), eq(partyTaxRegistrations.isActive, true))),
        )}`,
        purchasingOrgCount: this.db.$count(supplierPoEnrollments, eq(supplierPoEnrollments.supplierId, suppliers.id)),
        legalEntityCount: this.db.$count(supplierLeEnrollments, eq(supplierLeEnrollments.supplierId, suppliers.id)),
        itemCount: this.db.$count(supplierItems, eq(supplierItems.supplierId, suppliers.id)),
      })
      .from(suppliers)
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(eq(suppliers.id, id))
      .limit(1);
    return row;
  }

  // Counts a supplier's items, its party's people and the purchasing orgs and legal entities it is enrolled in, throwing
  // when it is out of reach
  async findCountsOrThrow(id: string): Promise<SupplierCounts> {
    const counts = await this.findById<SupplierCounts>(id, { select: this.counts() });
    if (!counts) throw new NotFoundException('Supplier not found.');
    return counts;
  }

  // Whether the party is already an outside supplier of the caller's organization
  isPartySupplier(partyId: string): Promise<boolean> {
    return this.exists(and(eq(suppliers.partyId, partyId), isNull(suppliers.supplyingSiteId)) as SQL);
  }

  // Whether the site already is an internal supplier of the caller's organization
  isSiteSupplier(siteId: string): Promise<boolean> {
    return this.exists(eq(suppliers.supplyingSiteId, siteId));
  }

  // Returns the internal supplier of the site, or nothing while the site supplies no other
  findBySupplyingSite(siteId: string): Promise<Supplier | undefined> {
    return this.model.findFirst({ where: { supplyingSiteId: siteId } });
  }

  // Loads an internal supplier with its site and that site's legal entity (its party's), or nothing for an outside one
  async findInternal(id: string): Promise<InternalSupplier | undefined> {
    const [row] = await this.db
      .select({
        id: suppliers.id,
        code: suppliers.code,
        siteId: sql<string>`${suppliers.supplyingSiteId}`,
        legalEntityId: sql<string>`${parties.legalEntityId}`,
      })
      .from(suppliers)
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(and(eq(suppliers.id, id), isNotNull(suppliers.supplyingSiteId), isNotNull(parties.legalEntityId)))
      .limit(1);
    return row;
  }

  // The supplier's record at a legal entity, active and posting-blocked as the organization and the legal entity set them
  // together; none when it isn't enrolled there
  async findLeEnrollmentState(
    id: string,
    legalEntityId: string,
  ): Promise<{ isActive: boolean; postingBlocked: boolean } | undefined> {
    const [row] = await this.db
      .select({ isActive: supplierLeEnrollmentActive, postingBlocked: supplierLeEnrollmentPostingBlocked })
      .from(supplierLeEnrollments)
      .innerJoin(suppliers, eq(suppliers.id, supplierLeEnrollments.supplierId))
      .where(and(eq(supplierLeEnrollments.supplierId, id), eq(supplierLeEnrollments.legalEntityId, legalEntityId)))
      .limit(1);
    return row;
  }

  // Returns the units the supplier offers the item in to a buyer in the legal entity, or null when it does not offer it
  async findOfferedUomIds(id: string, inventoryItemId: string, legalEntityId: string): Promise<string[] | null> {
    const [row] = await this.db
      .select({ uomIds: supplierOfferedUomIds(suppliers.id, inventoryItemId, legalEntityId) })
      .from(suppliers)
      .where(eq(suppliers.id, id))
      .limit(1);
    return row ? row.uomIds : null;
  }

  // Returns the sites that are internal suppliers of the caller's organization
  async findSupplyingSiteIds(): Promise<string[]> {
    const rows = await this.db
      .select({ siteId: sql<string>`${suppliers.supplyingSiteId}` })
      .from(suppliers)
      .where(isNotNull(suppliers.supplyingSiteId));
    return rows.map((row) => row.siteId);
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
      purchasingOrgCount: this.db.$count(supplierPoEnrollments, eq(supplierPoEnrollments.supplierId, suppliers.id)),
      legalEntityCount: this.db.$count(supplierLeEnrollments, eq(supplierLeEnrollments.supplierId, suppliers.id)),
    };
  }
}
