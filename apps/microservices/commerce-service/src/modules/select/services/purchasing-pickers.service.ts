import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import type { SiteInventoryItemSelectResult } from '@domain/inventory-items/repositories/inventory-items.repository';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import {
  type SupplierEnrollmentStanding,
  SupplierEnrollmentStandingValues,
  type SupplierSelectFilters,
} from '@domain/suppliers/repositories/suppliers.repository';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import { requestsAdditional, type SelectModeQueryOf, type SelectQueryResult } from '@vritti/api-sdk/select';
import type { NatsHeaders, NatsSiteContext } from '@vritti/platform/tenancy';
import { formatISO } from 'date-fns';
import {
  type BuyingWorkspace,
  InternalSupplyService,
} from '@/modules/site/internal-supply/services/internal-supply.service';
import { toSiteStockDisplay } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import { SupplierPickerPricesService } from '@/modules/site/purchasing-rules/services/supplier-picker-prices.service';
import {
  type AtSiteInventoryItemsSelectQueryDto,
  type ForSupplierInventoryItemsSelectQueryDto,
  type INVENTORY_ITEM_SELECT_MODES,
  InventoryItemSelectModeValues,
  type InventoryItemsSelectQueryDto,
  type QuotationInventoryItemsSelectQueryDto,
} from '../dto/request/inventory-items-select-query.dto';
import {
  type PricedSupplierItemsSelectQueryDto,
  type QuotationSupplierItemsSelectQueryDto,
  type SUPPLIER_ITEM_SELECT_MODES,
  SupplierItemSelectModeValues,
  type SupplierItemsSelectQueryDto,
} from '../dto/request/supplier-items-select-query.dto';
import {
  type PricedSuppliersSelectQueryDto,
  type QuotationRequestSuppliersSelectQueryDto,
  type SUPPLIER_SELECT_MODES,
  SupplierSelectModeValues,
} from '../dto/request/suppliers-select-query.dto';

@Injectable()
export class PurchasingPickersService {
  constructor(
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly suppliersService: SuppliersDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly supplierPickerPricesService: SupplierPickerPricesService,
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly orderingService: PurchaseOrderingService,
    private readonly internalSupplyService: InternalSupplyService,
    private readonly supplierQuotationsService: SupplierQuotationsDomainService,
    private readonly purchaseItemsService: PurchaseItemsDomainService,
  ) {}

  // Returns inventory item options in the request's mode: plain lists the items with their unit, and their free stock at
  // a site when asked for; atSite lists a site's items with their stock there; forSupplier those too, marking the
  // supplier's items and leaving out the ones the site's rules keep from it; quotation lists the items a quotation can take
  // another line for
  findInventoryItems(
    query: SelectModeQueryOf<typeof INVENTORY_ITEM_SELECT_MODES>,
    sites: NatsSiteContext[],
  ): Promise<SelectQueryResult> {
    switch (query.mode) {
      case InventoryItemSelectModeValues.AT_SITE:
        return this.findSiteInventoryItems(query, this.siteCurrencyOf(sites, query.atSiteId));
      case InventoryItemSelectModeValues.FOR_SUPPLIER:
        return this.findSupplierSiteInventoryItems(
          query,
          this.purchasesRepository.requireSiteOf(sites, query.atSiteId, 'atSiteId'),
        );
      case InventoryItemSelectModeValues.QUOTATION:
        return this.findQuotationInventoryItems(query);
      default:
        return this.findPlainInventoryItems(query);
    }
  }

  // Returns supplier options in the request's mode, one for each job a picker does: all for filters, item and
  // newItemSupplier for an item's suppliers, order, delivery, receipt and invoice for that document in a purchasing
  // org, quotation and quotationRequest for who can quote, priced for allocating an item at a site, enrollable for who
  // is not enrolled yet, biller for who may bill freight, insurance or customs
  findSuppliers(
    query: SelectModeQueryOf<typeof SUPPLIER_SELECT_MODES>,
    sites: NatsSiteContext[],
    workspace: Pick<NatsHeaders, 'purchasingOrgId' | 'legalEntityId' | 'siteId'>,
  ): Promise<SelectQueryResult> {
    switch (query.mode) {
      case SupplierSelectModeValues.ENROLLABLE:
        return this.suppliersService.findForSelect(query, {
          activeOnly: true,
          internalOnly: query.internalOnly,
          notEnrolledIn: PurchasingPickersService.enrollingWorkspace(workspace),
        });
      case SupplierSelectModeValues.PRICED:
        return this.findPricedSuppliers(query, sites, workspace);
      case SupplierSelectModeValues.ITEM:
        return this.suppliersService.findForSelect(query, {
          inventoryItemId: query.inventoryItemId,
          activeOnly: query.activeOnly,
          internalOnly: query.internalOnly,
        });
      case SupplierSelectModeValues.BILLER:
        return this.suppliersService.findForSelect(query, {
          billsCategory: query.category,
          suppliesImportId: query.importConsignmentId,
        });
      case SupplierSelectModeValues.NEW_ITEM_SUPPLIER:
        return this.suppliersService.findForSelect(query, { activeOnly: true, internalOnly: query.internalOnly });
      case SupplierSelectModeValues.ORDER:
      case SupplierSelectModeValues.DELIVERY:
        return this.suppliersService.findForTermsSelect(query, {
          ...PurchasingPickersService.standingIn(
            query.purchasingOrganizationId,
            SupplierEnrollmentStandingValues.ORDERABLE,
          ),
          internalOnly: query.internalOnly,
        });
      case SupplierSelectModeValues.RECEIPT:
        return this.suppliersService.findForTermsSelect(query, {
          ...PurchasingPickersService.standingIn(
            query.purchasingOrganizationId,
            SupplierEnrollmentStandingValues.ORDERABLE,
          ),
          outsideOnly: true,
        });
      case SupplierSelectModeValues.INVOICE:
        return this.suppliersService.findForTermsSelect(query, {
          ...PurchasingPickersService.standingIn(
            query.purchasingOrganizationId,
            SupplierEnrollmentStandingValues.ENROLLED,
          ),
          outsideOnly: true,
        });
      case SupplierSelectModeValues.QUOTATION:
        return this.suppliersService.findForTermsSelect(query, {
          ...PurchasingPickersService.standingIn(
            PurchasingPickersService.quotingPurchasingOrg(workspace),
            SupplierEnrollmentStandingValues.ACTIVE,
          ),
          outsideOnly: true,
        });
      case SupplierSelectModeValues.QUOTATION_REQUEST:
        return this.findQuotationRequestSuppliers(query);
      default:
        return this.suppliersService.findForSelect(query, { internalOnly: query.internalOnly });
    }
  }

  // Returns supplier item options in the request's mode: priced lists them with the price in force — one supplier's,
  // those a purchase order or goods receipt lacks yet; plain lists one supplier's items and units, with no price;
  // quotation those of the quotation's supplier it can take another line for
  findSupplierItems(query: SelectModeQueryOf<typeof SUPPLIER_ITEM_SELECT_MODES>): Promise<SelectQueryResult> {
    switch (query.mode) {
      case SupplierItemSelectModeValues.PLAIN:
        return this.findPlainSupplierItems(query);
      case SupplierItemSelectModeValues.QUOTATION:
        return this.findQuotationSupplierItems(query);
      default:
        return this.findPricedSupplierItems(query);
    }
  }

  // Lists the outside suppliers orderable in the purchase's purchasing org that sell an item still to allocate they have
  // no quotation for; what a site's sourcing rules allow is checked when a quote is used, not when it is
  // asked for
  private async findQuotationRequestSuppliers(
    query: QuotationRequestSuppliersSelectQueryDto,
  ): Promise<SelectQueryResult> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(query.purchaseId);
    const [items, quoted] = await Promise.all([
      this.purchaseItemsService.findUnallocatedItems(purchase.id),
      this.supplierQuotationsService.findQuotedPurchaseItems(
        purchase.id,
        formatISO(new Date(), { representation: 'date' }),
      ),
    ]);
    const sellers = await this.supplierItemsService.findSellersOf(_.map(items, 'inventoryItemId'));
    const stillToAsk = sellers.filter(({ supplierId, inventoryItemId }) =>
      items.some(
        (item) => item.inventoryItemId === inventoryItemId && !_.some(quoted, { supplierId, purchaseItemId: item.id }),
      ),
    );
    return this.suppliersService.findForTermsSelect(query, {
      ...PurchasingPickersService.standingIn(
        purchase.purchasingOrganizationId,
        SupplierEnrollmentStandingValues.ORDERABLE,
      ),
      outsideOnly: true,
      onlySupplierIds: _.uniq(_.map(stillToAsk, 'supplierId')),
    });
  }

  // The filters of a picker that buys in a purchasing org: its terms there, and only suppliers with the standing
  private static standingIn(
    purchasingOrganizationId: string,
    standing: SupplierEnrollmentStanding,
  ): Pick<SupplierSelectFilters, 'purchasingOrganizationId' | 'enrollment'> {
    return { purchasingOrganizationId, enrollment: { purchasingOrganizationId, standing } };
  }

  // The purchasing org of the request, the only workspace that enters quotations
  private static quotingPurchasingOrg({ purchasingOrgId }: Pick<NatsHeaders, 'purchasingOrgId'>): string {
    if (purchasingOrgId) return purchasingOrgId;
    throw new BadRequestException({
      label: 'Not a Purchasing Organization',
      detail: 'Quotations are entered in a purchasing organization. Open one to pick a supplier.',
    });
  }

  // Lists the suppliers enrolled at the site for an item, adding each one's price on the day asked (not after today at
  // the site), else today, and its lead time for the item, each only when the picker asks for it. One of our own sites
  // that would invoice the site is listed only when its catalog sells the item, and is priced from that catalog
  private async findPricedSuppliers(
    query: PricedSuppliersSelectQueryDto,
    sites: NatsSiteContext[],
    workspace: BuyingWorkspace,
  ): Promise<SelectQueryResult> {
    if (query.onDate) {
      const site = this.purchasesRepository.requireSiteOf(sites, query.enrolledAtSiteId, 'enrolledAtSiteId');
      this.orderingService.assertOrderDateNotAhead(query.onDate, site.timezone || undefined, 'onDate');
    }
    const filters = await this.pricedSupplierFilters(query, sites);
    const result = await this.suppliersService.findForPricedSelect(query, {
      ...filters,
      pricedItemId: query.pricedItemId,
      supplyingSiteIds: await this.findSellingSiteIds(query, workspace),
    });
    const at = { siteId: query.enrolledAtSiteId, purchasingOrgId: query.purchasingOrganizationId };
    const priced = requestsAdditional(query, 'itemPrice')
      ? await this.withCatalogPrices(
          await this.supplierPickerPricesService.withItemPrice(result, query.pricedItemId, query.pricedUomId, at, {
            onDate: query.onDate,
            quantity: query.pricedQuantity,
          }),
          query,
          workspace,
        )
      : result;
    if (!requestsAdditional(query, 'leadTimeDays')) return priced;
    return this.supplierPickerPricesService.withLeadTime(priced, query.pricedItemId, query.pricedUomId, at);
  }

  // Our own sites that can supply the item to the site asked for: without an invoice, or from a catalog that sells it.
  // Only a purchasing organization reads those catalogs, so any other workspace is offered every one of them
  private async findSellingSiteIds(
    query: PricedSuppliersSelectQueryDto,
    workspace: BuyingWorkspace,
  ): Promise<string[]> {
    const supplying = query.siteTaxContexts.filter((site) => site.siteId !== query.enrolledAtSiteId);
    if (!workspace.purchasingOrgId) return supplying.map((site) => site.siteId);
    const refusals = await this.internalSupplyService.findSaleRefusals(
      supplying.map((site) => ({
        receivingSiteId: query.enrolledAtSiteId,
        supplyingSiteId: site.siteId,
        inventoryItemId: query.pricedItemId,
      })),
      query.siteTaxContexts,
    );
    return supplying.filter((_site, index) => refusals[index] === null).map((site) => site.siteId);
  }

  // Fills the price of each option that is one of our own sites: it keeps none of its own, so its company's catalog
  // prices the item, or says why it does not
  private async withCatalogPrices(
    result: SelectQueryResult,
    query: PricedSuppliersSelectQueryDto,
    workspace: BuyingWorkspace,
  ): Promise<SelectQueryResult> {
    const listed = new Set(result.options.map((option) => option.additionals?.supplyingSiteId));
    const supplyingSites = query.siteTaxContexts.filter((site) => listed.has(site.siteId));
    const receivingSite = query.siteTaxContexts.find((site) => site.siteId === query.enrolledAtSiteId);
    if (!receivingSite || supplyingSites.length === 0) return result;
    const prices = await this.internalSupplyService.findCatalogPrices(
      {
        inventoryItemId: query.pricedItemId,
        uomId: query.pricedUomId,
        quantity: query.pricedQuantity,
        onDate: query.onDate,
        receivingSite,
        supplyingSites,
      },
      workspace,
    );
    const bySite = new Map(prices.map((price) => [price.supplyingSiteId, price]));
    return {
      ...result,
      options: result.options.map((option) => {
        const price = bySite.get(String(option.additionals?.supplyingSiteId));
        return price
          ? { ...option, additionals: { ...option.additionals, itemPrice: price.price, itemPriceNote: price.note } }
          : option;
      }),
    };
  }

  // The filters a priced picker lists by: the site's purchasing rules decide which suppliers stay for the item, and the
  // site's legal entity decides what one of our own sites offers it
  private async pricedSupplierFilters(
    query: PricedSuppliersSelectQueryDto,
    sites: NatsSiteContext[],
  ): Promise<SupplierSelectFilters> {
    const picker = await this.purchasingRulesService.findSupplierPicker(query.enrolledAtSiteId, {
      inventoryItemId: query.pricedItemId,
      onlySupplying: query.onlySupplying,
    });
    return {
      purchasingOrganizationId: query.purchasingOrganizationId,
      activeOnly: query.activeOnly,
      internalOnly: query.internalOnly,
      enrolledAtSiteId: query.enrolledAtSiteId,
      buyerLegalEntityId: sites.find((site) => site.siteId === query.enrolledAtSiteId)?.legalEntityId,
      supplyingInventoryItemIds: picker.itemIds,
      onlySupplying: picker.onlySupplying,
      onlySourced: picker.onlySourced,
    };
  }

  // Lists the items with their unit, leaving out those a site carries or a supplier has in every unit when named, adding
  // each one's free stock at the site named for stock when the picker asks for it
  private async findPlainInventoryItems(query: InventoryItemsSelectQueryDto): Promise<SelectQueryResult> {
    const result = await this.inventoryItemsService.findForSelect(query, {
      excludeOnSupplierId: query.excludeOnSupplierId,
      notAtSiteId: query.notAtSiteId,
      atSiteId: query.atSiteId,
      notOnOrderId: query.notOnOrderId,
      types: query.types,
      stockAtSiteId: query.stockAtSiteId,
    });
    if (!query.stockAtSiteId || !requestsAdditional(query, 'freeStock')) return result;
    return this.withFreeStock(result, query.stockAtSiteId);
  }

  // Lists the items with their unit that the quotation can take another line for
  private findQuotationInventoryItems(query: QuotationInventoryItemsSelectQueryDto): Promise<SelectQueryResult> {
    return this.inventoryItemsService.findForSelect(query, { quotableOnQuotationId: query.quotationId });
  }

  // Lists a site's items with their stock there, leaving out those already on a purchase when one is named
  private async findSiteInventoryItems(
    query: AtSiteInventoryItemsSelectQueryDto,
    leCurrencyCode: CurrencyCode,
  ): Promise<SelectQueryResult> {
    const result = await this.inventoryItemsService.findForSiteSelect(
      query,
      {
        siteId: query.atSiteId,
        stockStatus: query.stockStatus,
        categoryIds: query.categoryIds,
        notOnPurchaseId: query.notOnPurchaseId,
      },
      leCurrencyCode,
    );
    return this.withStockDisplay(query, result);
  }

  // Lists a site's items for a supplier, as far as the site's rules let it supply them, with their stock there
  private async findSupplierSiteInventoryItems(
    query: ForSupplierInventoryItemsSelectQueryDto,
    site: NatsSiteContext,
  ): Promise<SelectQueryResult> {
    const result = await this.inventoryItemsService.findForSupplierSiteSelect(
      query,
      {
        siteId: query.atSiteId,
        stockStatus: query.stockStatus,
        categoryIds: query.categoryIds,
        supplierId: query.supplierId,
        buyerLegalEntityId: site.legalEntityId,
        siteRequires: await this.purchasingRulesService.requiresSupplierItems(query.atSiteId),
      },
      site.currencyCode as CurrencyCode,
    );
    return this.withStockDisplay(query, result);
  }

  // Adds freeStock: what each item's quants at the site hold beyond what is reserved, outside shipping locations — read
  // for the whole page at once
  private async withFreeStock(result: SelectQueryResult, siteId: string): Promise<SelectQueryResult> {
    const freeStock = await this.quantsService.findFreeStockAtSite(
      siteId,
      result.options.map((option) => String(option.value)),
    );
    return {
      ...result,
      options: result.options.map((option) => ({
        ...option,
        additionals: { ...option.additionals, freeStock: freeStock.get(String(option.value)) ?? 0 },
      })),
    };
  }

  // Adds display when asked for: the stock and its levels in the item's display unit, worked out from the ratios and the
  // stock the select fetched for it
  private withStockDisplay(
    query: AtSiteInventoryItemsSelectQueryDto | ForSupplierInventoryItemsSelectQueryDto,
    result: SiteInventoryItemSelectResult,
  ): SelectQueryResult {
    if (!requestsAdditional(query, 'display')) return result;
    return {
      ...result,
      options: result.options.map((option) => {
        const additionals = option.additionals ?? {};
        const { displayUnitRatios } = additionals;
        if (!displayUnitRatios) return option;
        const stock = {
          onHand: additionals.onHand ?? null,
          safetyStock: additionals.safetyStock ?? null,
          reorderPoint: additionals.reorderPoint ?? null,
          maxStock: additionals.maxStock ?? null,
          locations: additionals.locations,
          inTransit: additionals.inTransit ?? 0,
          onPoPrimaryQty: additionals.onPoPrimaryQty ?? 0,
          requestedPrimaryQty: additionals.requestedPrimaryQty ?? 0,
          committedPrimaryQty: additionals.committedPrimaryQty ?? 0,
        };
        return {
          ...option,
          additionals: {
            ...additionals,
            display: toSiteStockDisplay(stock, (qty) =>
              this.uomConversionsService.toDisplayUomQuantity(qty, displayUnitRatios),
            ),
          },
        };
      }),
    };
  }

  // Lists the supplier items with the price in force, narrowed by the picker's inputs
  private findPricedSupplierItems(query: PricedSupplierItemsSelectQueryDto): Promise<SelectQueryResult> {
    const { mode, supplierId, purchaseOrderId, purchasingOrganizationId, excludeOnGoodsReceiptId, ...page } = query;
    return this.supplierItemsService.findForSelect(page, {
      supplierId,
      purchaseOrderId,
      purchasingOrganizationId,
      excludeOnGoodsReceiptId,
    });
  }

  // Lists one supplier's items and units
  private findPlainSupplierItems(query: SupplierItemsSelectQueryDto): Promise<SelectQueryResult> {
    const { mode, supplierId, ...page } = query;
    return this.supplierItemsService.findForPlainSelect(page, supplierId);
  }

  // Lists the items and units of the quotation's supplier that the quotation can take another line for
  private findQuotationSupplierItems(query: QuotationSupplierItemsSelectQueryDto): Promise<SelectQueryResult> {
    const { mode, quotationId, ...page } = query;
    return this.supplierItemsService.findForQuotationSelect(page, quotationId);
  }

  // The currency of a site's legal entity, which its stock is valued in, from the request's site contexts
  private siteCurrencyOf(sites: NatsSiteContext[], siteId: string): CurrencyCode {
    return this.purchasesRepository.requireSiteOf(sites, siteId, 'atSiteId').currencyCode as CurrencyCode;
  }

  // The workspace a supplier is enrolled in from: a purchasing organization, or a legal entity's own workspace
  private static enrollingWorkspace(
    workspace: Pick<NatsHeaders, 'purchasingOrgId' | 'legalEntityId' | 'siteId'>,
  ): { purchasingOrganizationId: string } | { legalEntityId: string } {
    if (workspace.purchasingOrgId) return { purchasingOrganizationId: workspace.purchasingOrgId };
    if (workspace.legalEntityId && !workspace.siteId) return { legalEntityId: workspace.legalEntityId };
    throw new BadRequestException({
      label: 'Not an Enrolling Workspace',
      detail: 'Suppliers are enrolled in a purchasing organization or in a legal entity.',
    });
  }
}
