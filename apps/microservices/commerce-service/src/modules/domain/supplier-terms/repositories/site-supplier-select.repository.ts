import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, not, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  blockedForEvery,
  currentPurchasingOrgId,
  hasSupplierItem,
  onSourceList,
  parties,
  paymentTermNames,
  readPurchasingOrgIds,
  supplierPoEnrollments,
  supplierSoldUoms,
  suppliers,
} from '@/db/schema';

export type SiteSupplierSelectFilters = {
  activeOnly?: boolean;
  supplyingInventoryItemIds?: string[];
  onlySupplying?: boolean;
  // The site whose source list decides: suppliers it blocks for every picked item drop out, and with onlySourced only
  // those on it stay
  sourceListSiteId?: string;
  onlySourced?: boolean;
};

// The purchasing org a workspace buys for: a purchasing org's own, else the first a site or LE reads (a site's standard)
const workspacePurchasingOrgId = () => sql`coalesce(${currentPurchasingOrgId()}, (${readPurchasingOrgIds()})[1])`;

@Injectable()
export class SiteSupplierSelectRepository extends PrimaryBaseRepository<typeof suppliers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, suppliers);
  }

  // Options of the suppliers enrolled in the site's purchasing org with their terms there and, with
  // supplyingInventoryItemIds, whether each supplies the item
  findForSiteSelectOptions(page: SelectPageOptions, filters: SiteSupplierSelectFilters) {
    return this.findForSelect({
      ...this.siteSupplierSelect(page, filters),
      additionals: { allowed: this.siteSupplierFields(filters) },
    });
  }

  // Supplier options for an item: the plain fields plus the units each supplier sells the item in, and its price today
  // once the service computes it
  findForPricedSiteSelectOptions(
    page: SelectPageOptions,
    filters: SiteSupplierSelectFilters & { pricedItemId: string },
  ) {
    return this.findForSelect({
      ...this.siteSupplierSelect(page, filters),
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

  // What every site supplier picker lists by: the suppliers enrolled in the site's purchasing org, narrowed by the
  // picker's filters unless the caller resolves picked values
  private siteSupplierSelect(page: SelectPageOptions, filters: SiteSupplierSelectFilters) {
    return {
      ...page,
      value: { default: 'id', allowed: { id: suppliers.id } },
      label: { default: 'displayName', allowed: { displayName: parties.displayName } },
      description: { default: 'code', allowed: { code: suppliers.code } },
      searchKeys: ['displayName', 'code'],
      orderBy: { default: 'displayName', allowed: { displayName: parties.displayName, code: suppliers.code } },
      joins: [
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' as const },
        {
          table: supplierPoEnrollments,
          on: and(
            eq(supplierPoEnrollments.supplierId, suppliers.id),
            eq(supplierPoEnrollments.purchasingOrganizationId, workspacePurchasingOrgId()),
          ) as SQL,
          type: 'inner' as const,
        },
      ],
      conditions: page.values ? [] : this.siteSupplierConditions(filters),
    };
  }

  // The fields every site supplier picker may return
  private siteSupplierFields(filters: SiteSupplierSelectFilters) {
    const supplies = this.suppliesAnyItem(filters);
    return {
      code: suppliers.code,
      currencyCode: supplierPoEnrollments.currencyCode,
      currencyCodes: supplierPoEnrollments.currencyCodes,
      paymentTermId: supplierPoEnrollments.paymentTermId,
      paymentTermName: {
        value: sql<string | null>`${paymentTermNames.paymentTermName}`,
        join: {
          table: paymentTermNames,
          on: eq(paymentTermNames.paymentTermNameId, supplierPoEnrollments.paymentTermId),
        },
      },
      purchasingBlocked: sql<boolean>`${suppliers.purchasingBlocked} or ${supplierPoEnrollments.purchasingBlocked}`,
      isActive: sql<boolean>`${suppliers.isActive} and ${supplierPoEnrollments.isActive}`,
      suppliesItem: supplies ? sql<boolean>`${supplies}` : sql<boolean>`false`,
    };
  }

  // activeOnly keeps the suppliers active in the purchasing org, onlySupplying those set up for any of
  // supplyingInventoryItemIds; at a source list's site those it blocks for every item drop out, and onlySourced keeps
  // only those on it
  private siteSupplierConditions(filters: SiteSupplierSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.activeOnly) {
      conditions.push(eq(suppliers.isActive, true), eq(supplierPoEnrollments.isActive, true));
    }
    const supplies = this.suppliesAnyItem(filters);
    if (supplies && filters.onlySupplying) conditions.push(supplies);
    const itemIds = filters.supplyingInventoryItemIds ?? [];
    if (filters.sourceListSiteId && itemIds.length > 0) {
      conditions.push(not(blockedForEvery(suppliers.id, filters.sourceListSiteId, itemIds)));
      if (filters.onlySourced) conditions.push(onSourceList(suppliers.id, filters.sourceListSiteId, itemIds));
    }
    return conditions;
  }

  // Whether the supplier was set up for any of the picker's items
  private suppliesAnyItem(filters: SiteSupplierSelectFilters): SQL | undefined {
    return filters.supplyingInventoryItemIds?.length
      ? hasSupplierItem(suppliers.id, filters.supplyingInventoryItemIds)
      : undefined;
  }
}
