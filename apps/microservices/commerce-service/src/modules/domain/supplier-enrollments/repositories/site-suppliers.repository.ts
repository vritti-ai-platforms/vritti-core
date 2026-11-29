import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, eq, exists, inArray, isNotNull, isNull, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn } from '@vritti/api-sdk/drizzle-pg-core';
import { NotFoundException } from '@vritti/api-sdk/exceptions';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  currentSiteId,
  hasSupplierItem,
  type PartyIdentifierType,
  parties,
  partyBankAccounts,
  partyIdentifiers,
  partyTaxRegistrations,
  paymentTermNames,
  paymentTerms,
  supplierBilling,
  supplierEnrollments,
  supplierItems,
  supplierQuotationSites,
  supplierQuotations,
  supplierSiteItems,
  supplierSoldUoms,
  suppliers,
  TaxIdIdentifierTypes,
  taxJurisdictions,
} from '@/db/schema';
import {
  type SupplierEnrollmentStatus,
  SupplierEnrollmentStatusValues,
} from '../dto/entity/supplier-enrollment-row.dto';
import {
  orderEmail,
  orderParty,
  orderPhone,
  orderRel,
  type SupplierEnrollmentDetailRecord,
  type SupplierEnrollmentRowRecord,
} from './supplier-enrollments.repository';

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

export type SiteSupplierSelectFilters = {
  enrollmentStatus?: SupplierEnrollmentStatus;
  activeOnly?: boolean;
  supplyingInventoryItemIds?: string[];
  onlySupplying?: boolean;
};

// The rows a supplier's list tabs show at a site: the site lists the items it carries once enrolled, the supplier's whole
// catalog before
export type SupplierSiteCountsRow = {
  enrollmentId: string | null;
  itemCount: number;
  carriedItemCount: number;
  quotationCount: number;
  invoiceCount: number;
};

@Injectable()
export class SiteSuppliersDomainRepository extends PrimaryBaseRepository<typeof suppliers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, suppliers);
  }

  // Every supplier of the legal entity with the site's enrollment when there is one — the site's suppliers table
  findForSiteTable(
    legalEntityId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
    siteId?: string,
  ): Promise<{ result: SupplierEnrollmentRowRecord[]; count: number }> {
    return this.findAllAndCount<SupplierEnrollmentRowRecord>({
      select: this.rowSelection(siteId),
      joins: [this.partyJoin(), ...this.enrollmentJoins(siteId)],
      where: and(eq(suppliers.legalEntityId, legalEntityId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Loads a supplier of the legal entity as one site sees it, enrolled or not, throwing when it does not exist
  async findDetailOrThrow(
    legalEntityId: string,
    supplierId: string,
    siteId?: string,
  ): Promise<SupplierEnrollmentDetailRecord> {
    const row = await this.findById<SupplierEnrollmentDetailRecord>(supplierId, {
      select: {
        ...this.rowSelection(siteId),
        partyTaxId: partyTaxIdField<string>(partyIdentifiers.idValue),
        partyTaxIdType: partyTaxIdField<PartyIdentifierType>(partyIdentifiers.idType),
      },
      joins: [this.partyJoin(), ...this.enrollmentJoins(siteId)],
      where: eq(suppliers.legalEntityId, legalEntityId),
    });
    if (!row) throw new NotFoundException('Supplier not found.');
    return row;
  }

  // Counts a supplier's items, quotations and invoices as one site sees it, enrolled or not, throwing when it does not
  // exist
  async findCountsOrThrow(legalEntityId: string, supplierId: string, siteId?: string): Promise<SupplierSiteCountsRow> {
    const row = await this.findById<SupplierSiteCountsRow>(supplierId, {
      select: { enrollmentId: supplierEnrollments.id, ...this.siteCounts(siteId) },
      joins: [{ table: supplierEnrollments, on: this.enrollmentAtSite(siteId) }],
      where: eq(suppliers.legalEntityId, legalEntityId),
    });
    if (!row) throw new NotFoundException('Supplier not found.');
    return row;
  }

  // Supplier options of the legal entity with each one's enrollment at the session site and, with
  // supplyingInventoryItemIds, whether it supplies the item there
  findForSiteSelectOptions(legalEntityId: string, page: SelectPageOptions, filters: SiteSupplierSelectFilters) {
    return this.findForSelect({
      ...this.siteSupplierSelect(legalEntityId, page, filters),
      additionals: { allowed: this.siteSupplierFields(filters) },
    });
  }

  // Supplier options for an item: the plain fields plus the units each supplier sells the item in, and its price today
  // once the service computes it
  findForPricedSiteSelectOptions(
    legalEntityId: string,
    page: SelectPageOptions,
    filters: SiteSupplierSelectFilters & { pricedItemId: string },
  ) {
    return this.findForSelect({
      ...this.siteSupplierSelect(legalEntityId, page, filters),
      additionals: {
        allowed: {
          ...this.siteSupplierFields(filters),
          soldUomIds: {
            value: sql<string[] | null>`${supplierSoldUoms.soldUomIds}`,
            join: {
              table: supplierSoldUoms,
              on: and(
                eq(supplierSoldUoms.soldSupplierId, suppliers.id),
                eq(supplierSoldUoms.soldInventoryItemId, filters.pricedItemId),
              ),
            },
          },
          itemPrice: computedAdditional<object | null>(),
        },
      },
    });
  }

  // What every site supplier picker lists by: the legal entity's suppliers with their enrollment at the session site,
  // narrowed by the picker's filters unless the caller resolves picked values
  private siteSupplierSelect(legalEntityId: string, page: SelectPageOptions, filters: SiteSupplierSelectFilters) {
    return {
      ...page,
      value: { default: 'id', allowed: { id: suppliers.id } },
      label: { default: 'displayName', allowed: { displayName: parties.displayName } },
      description: { default: 'code', allowed: { code: suppliers.code } },
      searchKeys: ['displayName', 'code'],
      orderBy: { default: 'displayName', allowed: { displayName: parties.displayName, code: suppliers.code } },
      joins: [
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' as const },
        { table: supplierEnrollments, on: this.enrollmentAtSite(), type: 'left' as const },
      ],
      conditions: [
        eq(suppliers.legalEntityId, legalEntityId),
        ...(page.values ? [] : this.siteSupplierConditions(filters)),
      ],
    };
  }

  // The fields every site supplier picker may return
  private siteSupplierFields(filters: SiteSupplierSelectFilters) {
    const supplies = this.suppliesAnyItem(filters);
    return {
      code: suppliers.code,
      currencyCode: suppliers.currencyCode,
      currencyCodes: suppliers.currencyCodes,
      defaultPaymentTermId: suppliers.defaultPaymentTermId,
      paymentTermId: supplierEnrollments.paymentTermId,
      paymentTermName: {
        value: sql<string | null>`${paymentTermNames.paymentTermName}`,
        join: {
          table: paymentTermNames,
          on: sql`${paymentTermNames.paymentTermNameId} = coalesce(${supplierEnrollments.paymentTermId}, ${suppliers.defaultPaymentTermId})`,
        },
      },
      purchasingBlocked: suppliers.purchasingBlocked,
      enrollmentStatus: sql<SupplierEnrollmentStatus>`case when ${supplierEnrollments.id} is null then ${SupplierEnrollmentStatusValues.NOT_ENROLLED} else ${SupplierEnrollmentStatusValues.ENROLLED} end`,
      isActive: sql<boolean>`${suppliers.isActive} and coalesce(${supplierEnrollments.isActive}, true)`,
      suppliesItem: supplies ? sql<boolean>`${supplies}` : sql<boolean>`false`,
    };
  }

  // enrollmentStatus keeps the suppliers enrolled (or not) at the site, activeOnly those active there, and onlySupplying
  // those set up for any of supplyingInventoryItemIds
  private siteSupplierConditions(filters: SiteSupplierSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.enrollmentStatus) {
      conditions.push(
        filters.enrollmentStatus === SupplierEnrollmentStatusValues.ENROLLED
          ? isNotNull(supplierEnrollments.id)
          : isNull(supplierEnrollments.id),
      );
    }
    if (filters.activeOnly) {
      conditions.push(
        eq(suppliers.isActive, true),
        or(isNull(supplierEnrollments.id), eq(supplierEnrollments.isActive, true)) as SQL,
      );
    }
    const supplies = this.suppliesAnyItem(filters);
    if (supplies && filters.onlySupplying) conditions.push(supplies);
    return conditions;
  }

  // Whether the supplier was set up for any of the picker's items
  private suppliesAnyItem(filters: SiteSupplierSelectFilters): SQL | undefined {
    return filters.supplyingInventoryItemIds?.length
      ? hasSupplierItem(suppliers.id, filters.supplyingInventoryItemIds)
      : undefined;
  }

  // Selects the shared enrollment row columns of a supplier at a site, enrolled or not
  private rowSelection(siteId?: string) {
    return {
      id: supplierEnrollments.id,
      siteId: sql<string>`${siteId ?? currentSiteId()}`,
      supplierId: suppliers.id,
      supplierCode: suppliers.code,
      partyId: suppliers.partyId,
      partyName: parties.displayName,
      partyType: parties.partyType,
      currencyCode: suppliers.currencyCode,
      currencyCodes: suppliers.currencyCodes,
      defaultPaymentTermId: suppliers.defaultPaymentTermId,
      isActive: supplierEnrollments.isActive,
      isSupplierActive: suppliers.isActive,
      purchasingBlocked: suppliers.purchasingBlocked,
      paymentBlocked: suppliers.paymentBlocked,
      paymentTermId: supplierEnrollments.paymentTermId,
      paymentTermName: paymentTerms.name,
      partyTaxRegistrationId: supplierEnrollments.partyTaxRegistrationId,
      registrationNumber: partyTaxRegistrations.registrationNumber,
      registrationCountryCode: partyTaxRegistrations.countryCode,
      registrationJurisdictionName: taxJurisdictions.name,
      partyBankAccountId: supplierEnrollments.partyBankAccountId,
      bankAccountName: partyBankAccounts.accountName,
      orderRelationshipId: supplierEnrollments.orderRelationshipId,
      orderContactLabel: orderRel.jobTitle,
      orderContactName: orderParty.displayName,
      orderEmailCommunicationId: supplierEnrollments.orderEmailCommunicationId,
      orderEmail: orderEmail.value,
      orderPhoneCommunicationId: supplierEnrollments.orderPhoneCommunicationId,
      orderPhone: orderPhone.value,
      enrolledAt: supplierEnrollments.createdAt,
    };
  }

  // Counts the rows each of a supplier's list tabs shows at a site. A named site is one the legal entity reads: its
  // quotations are those posted to it and its invoices those entered there; the request's site reads its own through RLS
  private siteCounts(siteId?: string) {
    const supplierItemIds = this.db
      .select({ id: supplierItems.id })
      .from(supplierItems)
      .where(eq(supplierItems.supplierId, suppliers.id));
    const postedToSite = siteId
      ? exists(
          this.db
            .select({ one: sql`1` })
            .from(supplierQuotationSites)
            .where(
              and(
                eq(supplierQuotationSites.quotationId, supplierQuotations.id),
                eq(supplierQuotationSites.siteId, siteId),
              ),
            ),
        )
      : undefined;
    return {
      itemCount: this.db.$count(supplierItems, eq(supplierItems.supplierId, suppliers.id)),
      carriedItemCount: this.db.$count(
        supplierSiteItems,
        and(
          eq(supplierSiteItems.siteId, siteId ?? currentSiteId()),
          inArray(supplierSiteItems.supplierItemId, supplierItemIds),
        ),
      ),
      quotationCount: this.db.$count(
        supplierQuotations,
        and(eq(supplierQuotations.supplierId, suppliers.id), postedToSite),
      ),
      invoiceCount: this.db.$count(
        supplierBilling,
        and(eq(supplierBilling.supplierId, suppliers.id), siteId ? eq(supplierBilling.siteId, siteId) : undefined),
      ),
    };
  }

  // Joins the supplier's party, which every supplier has
  private partyJoin(): RepositoryJoin {
    return { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' };
  }

  // Joins the site's enrollment and its picks; every one is null when the supplier is not enrolled there
  private enrollmentJoins(siteId?: string): RepositoryJoin[] {
    return [
      { table: supplierEnrollments, on: this.enrollmentAtSite(siteId) },
      { table: paymentTerms, on: eq(paymentTerms.id, supplierEnrollments.paymentTermId) },
      { table: partyTaxRegistrations, on: eq(partyTaxRegistrations.id, supplierEnrollments.partyTaxRegistrationId) },
      { table: taxJurisdictions, on: eq(taxJurisdictions.id, partyTaxRegistrations.jurisdictionId) },
      { table: partyBankAccounts, on: eq(partyBankAccounts.id, supplierEnrollments.partyBankAccountId) },
      { table: orderRel, on: eq(orderRel.id, supplierEnrollments.orderRelationshipId) },
      { table: orderParty, on: eq(orderParty.id, orderRel.childPartyId) },
      { table: orderEmail, on: eq(orderEmail.id, supplierEnrollments.orderEmailCommunicationId) },
      { table: orderPhone, on: eq(orderPhone.id, supplierEnrollments.orderPhoneCommunicationId) },
    ];
  }

  // Matches the enrollment row of the supplier at the named site, else at the request's site
  private enrollmentAtSite(siteId?: string): SQL {
    return and(
      eq(supplierEnrollments.supplierId, suppliers.id),
      eq(supplierEnrollments.siteId, siteId ?? currentSiteId()),
    ) as SQL;
  }
}
