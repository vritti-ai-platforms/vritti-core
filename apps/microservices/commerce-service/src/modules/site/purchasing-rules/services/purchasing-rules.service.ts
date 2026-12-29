import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchasingOrgSupplierSettingsDomainService } from '@domain/purchasing-org-supplier-settings/services/purchasing-org-supplier-settings.service';
import { SitePurchasingSettingsDomainService } from '@domain/site-purchasing-settings/services/site-purchasing-settings.service';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import {
  SourcingStatusValues,
  type SupplierItemLine,
  SupplierItemsDomainService,
} from '@domain/supplier-items/services/supplier-items.service';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { differenceInCalendarDays, parseISO } from 'date-fns';

export interface OrderedLine {
  id: string;
  inventoryItemId: string;
  uomId: string;
  mrpId: string | null;
  expectedDeliveryDate: string;
  unitPrice: bigint;
  currencyCode: string;
  sourceUnitPrice: bigint | null;
  sourceCurrencyCode: string | null;
  schemeBuyQty: number | null;
  schemeFreeQty: number | null;
}

export interface SentOrder {
  siteId: string;
  supplierId: string;
  poNumber: string;
  orderDate: string;
  purchasingOrgId?: string;
}

export interface SupplierPick {
  inventoryItemId: string;
  onlySupplying?: boolean;
}

// A site's items to be quoted, split by whether its rules buy them only from suppliers with a sourcing rule
export interface SiteItemsToQuote {
  siteId: string;
  ruledItemIds: string[];
  openItemIds: string[];
}

export interface SupplierPicker {
  itemIds: string[];
  // Only suppliers set up for any of the items, as the picker asked
  onlySupplying: boolean;
  onlySourced: boolean;
}

const MAX_LEAD_TIME_DAYS = 365;

@Injectable()
export class PurchasingRulesService {
  private readonly logger = new Logger(PurchasingRulesService.name);

  constructor(
    private readonly settingsService: SitePurchasingSettingsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly purchaseItemsService: PurchaseItemsDomainService,
    private readonly purchasingOrgSupplierSettings: PurchasingOrgSupplierSettingsDomainService,
  ) {}

  // Records what a sent purchase order bought when the site's Info Update rule is on: each line's supplier item —
  // created with the order's lead time when the supplier has none in that unit, unless the organization doesn't let the
  // sending purchasing organization add supplier items, which skips that line — and, when the order is sent from its
  // purchasing organization's workspace, the line as the last the site ordered that supplier item on at its MRP. An order writes
  // no price: an item with no price in force is priced from its last order instead (SAP's info update). Runs inside
  // the caller's transaction
  async recordSentOrder(order: SentOrder, lines: OrderedLine[]): Promise<void> {
    const settings = await this.settingsService.findForSite(order.siteId);
    if (!settings.updateSupplierItemsFromOrders) return;
    const mayAddSupplierItems =
      !order.purchasingOrgId ||
      (await this.purchasingOrgSupplierSettings.purchaseOrdersAddSupplierItems(order.purchasingOrgId));
    const unique = _.uniqBy(lines, (line) => `${line.inventoryItemId}:${line.uomId}:${line.mrpId}`);
    let recorded = 0;
    for (const line of unique) {
      if (
        !mayAddSupplierItems &&
        !(await this.supplierItemsService.findByItemAndUnit(order.supplierId, line.inventoryItemId, line.uomId))
      ) {
        continue;
      }
      const supplierItemId = await this.supplierItemsService.findOrCreateItem({
        supplierId: order.supplierId,
        inventoryItemId: line.inventoryItemId,
        uomId: line.uomId,
        supplierItemCode: null,
        defaultLeadTimeDays: PurchasingRulesService.leadTimeOf(order.orderDate, line.expectedDeliveryDate),
      });
      if (!order.purchasingOrgId) continue;
      await this.supplierItemPricesService.recordLastOrder({
        supplierItemId,
        purchasingOrganizationId: order.purchasingOrgId,
        siteId: order.siteId,
        // An MRP is in the order's currency, so a line quoted in another names none
        mrpId: line.sourceCurrencyCode ? null : line.mrpId,
        purchaseOrderItemId: line.id,
      });
      recorded += 1;
    }
    this.logger.log(
      `Info Update from ${order.poNumber}: ${unique.length} supplier items, ${recorded} last orders recorded`,
    );
  }

  // Whether the site buys every item only from suppliers that have it set up there
  async requiresSupplierItems(siteId: string): Promise<boolean> {
    return (await this.settingsService.findForSite(siteId)).sourcingRulesRequired;
  }

  // Resolves what a supplier picker at the site narrows by for an item: the item, and the suppliers its rules allow
  async findSupplierPicker(siteId: string, pick: SupplierPick): Promise<SupplierPicker> {
    const itemIds = [pick.inventoryItemId];
    const required = await this.findRequiredItemIds(siteId, itemIds);
    return { itemIds, onlySupplying: pick.onlySupplying === true, onlySourced: required.size > 0 };
  }

  // Returns a purchase's items still to allocate by site, each split by what the site's rules ask of a supplier
  async findItemsToQuote(purchaseId: string): Promise<SiteItemsToQuote[]> {
    const items = await this.purchaseItemsService.findUnallocatedItems(purchaseId);
    return Promise.all(
      Object.entries(_.groupBy(items, (item) => item.siteId)).map(async ([siteId, ofSite]) => {
        const itemIds = _.uniq(ofSite.map((item) => item.inventoryItemId));
        const required = await this.findRequiredItemIds(siteId, itemIds);
        const [ruledItemIds, openItemIds] = _.partition(itemIds, (itemId) => required.has(itemId));
        return { siteId, ruledItemIds, openItemIds };
      }),
    );
  }

  // Of the given items, those whose purchase at the site needs the supplier's item set up there: every one while the
  // site's rule is on, else those the legal entity ties to it item by item
  async findRequiredItemIds(siteId: string, inventoryItemIds: string[]): Promise<Set<string>> {
    const uniqueIds = _.uniq(inventoryItemIds);
    if (uniqueIds.length === 0) return new Set();
    const settings = await this.settingsService.findForSite(siteId);
    if (settings.sourcingRulesRequired) return new Set(uniqueIds);
    return new Set(await this.inventoryItemSitesRepository.findSourcingRulesRequiredIds(uniqueIds, siteId));
  }

  // Returns the items the site may not buy from the supplier on a line's date: blocked, or lacking a rule
  async findUnsourcedItemIds(supplierId: string, siteId: string, lines: SupplierItemLine[]): Promise<Set<string>> {
    const [required, sourcing] = await Promise.all([
      this.findRequiredItemIds(
        siteId,
        lines.map((line) => line.inventoryItemId),
      ),
      this.supplierItemsService.findSourcing(supplierId, siteId, lines),
    ]);
    return new Set(
      lines
        .filter(
          (line, index) =>
            sourcing[index] === SourcingStatusValues.BLOCKED ||
            (required.has(line.inventoryItemId) && sourcing[index] !== SourcingStatusValues.HAS_SOURCING_RULE),
        )
        .map((line) => line.inventoryItemId),
    );
  }

  // Rejects lines the site's sourcing rules block or leave without a required rule on the line's date
  async assertSourced(supplierId: string, siteId: string, lines: SupplierItemLine[], field: string): Promise<void> {
    const [required, sourcing] = await Promise.all([
      this.findRequiredItemIds(
        siteId,
        lines.map((line) => line.inventoryItemId),
      ),
      this.supplierItemsService.findSourcing(supplierId, siteId, lines),
    ]);
    if (sourcing.includes(SourcingStatusValues.BLOCKED)) {
      throw new BadRequestException({
        label: 'Supplier Blocked',
        detail: "This site's sourcing rules block the supplier for the item. Pick another supplier.",
        errors: [{ field, message: 'Blocked at this site' }],
      });
    }
    const unlisted = lines.some(
      (line, index) => required.has(line.inventoryItemId) && sourcing[index] !== SourcingStatusValues.HAS_SOURCING_RULE,
    );
    if (unlisted) {
      throw new BadRequestException({
        label: 'No Sourcing Rule',
        detail:
          'This site needs a sourcing rule for the item. Add one for the supplier, or pick a supplier that has one.',
        errors: [{ field, message: 'No sourcing rule at this site' }],
      });
    }
  }

  // Days from the order to the expected delivery, within what a supplier item holds; none when the line is due on the
  // order date, which is where a line without a known lead time starts
  private static leadTimeOf(orderDate: string, expectedDeliveryDate: string): number | null {
    const days = differenceInCalendarDays(parseISO(expectedDeliveryDate), parseISO(orderDate));
    return days > 0 ? Math.min(days, MAX_LEAD_TIME_DAYS) : null;
  }
}
