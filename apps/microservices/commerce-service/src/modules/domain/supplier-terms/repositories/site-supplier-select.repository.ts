import type { SupplierPickerPriceSource } from '@domain/supplier-item-prices/dto/entity/supplier-picker-price-source';
import type { SupplyingSiteDto } from '@domain/suppliers/dto/entity/supplying-site.dto';
import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, isNotNull, isNull, not, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  blockedForEvery,
  hasSourcingRule,
  isPreferredSupplierAt,
  otherThanSite,
  parties,
  paymentTermNames,
  supplierOfferedUomIds,
  supplierPoEnrollments,
  suppliers,
  suppliesItem,
} from '@/db/schema';

export type SiteSupplierSelectFilters = {
  purchasingOrgId: string;
  activeOnly?: boolean;
  // Leaves out the suppliers blocked from purchasing
  orderableOnly?: boolean;
  // Leaves out our own sites
  outsideOnly?: boolean;
  supplyingInventoryItemIds?: string[];
  onlySupplying?: boolean;
  sourcingRuleSiteId?: string;
  onlySourced?: boolean;
  internalOnly?: boolean;
};

@Injectable()
export class SiteSupplierSelectRepository extends PrimaryBaseRepository<typeof suppliers> {
  constructor(database: PrimaryDatabaseService) {
    super(database, suppliers);
  }

  // Options of the suppliers enrolled in the site's purchasing org with their terms there
  findForSiteSelectOptions(page: SelectPageOptions, filters: SiteSupplierSelectFilters) {
    return this.findForSelect({
      ...this.siteSupplierSelect(page, filters),
      additionals: { allowed: this.siteSupplierFields() },
    });
  }

  // Returns supplier options for an item: the preferred supplier first, with the units it sells
  findForPricedSiteSelectOptions(
    page: SelectPageOptions,
    filters: SiteSupplierSelectFilters & { pricedItemId: string },
  ) {
    const isPreferred = filters.sourcingRuleSiteId
      ? sql<boolean>`${isPreferredSupplierAt(suppliers.id, filters.sourcingRuleSiteId, filters.pricedItemId)}`
      : sql<boolean>`false`;
    const supplies = this.suppliesAnyItem(filters);
    return this.findForSelect({
      ...this.siteSupplierSelect(page, filters),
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
          ...this.siteSupplierFields(),
          suppliesItem: supplies ? sql<boolean>`${supplies}` : sql<boolean>`false`,
          isPreferred,
          soldUomIds: supplierOfferedUomIds(suppliers.id, filters.pricedItemId),
          itemPrice: computedAdditional<object | null>({ needs: ['supplyingSiteId'] }),
          itemPriceSource: computedAdditional<SupplierPickerPriceSource>({ needs: ['supplyingSiteId'] }),
          itemPriceNote: computedAdditional<string | null>(),
          itemDeliveryCost: computedAdditional<object | null>(),
          leadTimeDays: computedAdditional<number | null>(),
        },
      },
    });
  }

  // What every site supplier picker lists by: the suppliers enrolled in the picker's purchasing org, narrowed by the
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
            eq(supplierPoEnrollments.purchasingOrganizationId, filters.purchasingOrgId),
          ) as SQL,
          type: 'inner' as const,
        },
      ],
      conditions: page.values ? [] : this.siteSupplierConditions(filters),
    };
  }

  // The fields every site supplier picker may return
  private siteSupplierFields() {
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
      supplyingSiteId: suppliers.supplyingSiteId,
      supplyingSite: computedAdditional<SupplyingSiteDto | null>({ needs: ['supplyingSiteId'] }),
    };
  }

  // Builds the picker's conditions: active, not blocked, our own sites only or none of them, supplying the items, not the site itself, and what the
  // site's rules allow
  private siteSupplierConditions(filters: SiteSupplierSelectFilters): SQL[] {
    const conditions: SQL[] = [];
    if (filters.sourcingRuleSiteId) conditions.push(otherThanSite(filters.sourcingRuleSiteId));
    if (filters.internalOnly) conditions.push(isNotNull(suppliers.supplyingSiteId));
    if (filters.outsideOnly) conditions.push(isNull(suppliers.supplyingSiteId));
    if (filters.orderableOnly) {
      conditions.push(eq(suppliers.purchasingBlocked, false), eq(supplierPoEnrollments.purchasingBlocked, false));
    }
    if (filters.activeOnly) {
      conditions.push(eq(suppliers.isActive, true), eq(supplierPoEnrollments.isActive, true));
    }
    const supplies = this.suppliesAnyItem(filters);
    if (supplies && filters.onlySupplying) conditions.push(supplies);
    const itemIds = filters.supplyingInventoryItemIds ?? [];
    if (filters.sourcingRuleSiteId && itemIds.length > 0) {
      conditions.push(not(blockedForEvery(suppliers.id, filters.sourcingRuleSiteId, itemIds)));
      if (filters.onlySourced) conditions.push(hasSourcingRule(suppliers.id, filters.sourcingRuleSiteId, itemIds));
    }
    return conditions;
  }

  // Whether the supplier offers any of the picker's items
  private suppliesAnyItem(filters: SiteSupplierSelectFilters): SQL | undefined {
    return filters.supplyingInventoryItemIds?.length
      ? suppliesItem(suppliers.id, filters.supplyingInventoryItemIds)
      : undefined;
  }
}
