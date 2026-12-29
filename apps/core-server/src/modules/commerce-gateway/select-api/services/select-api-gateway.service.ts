import type { CategoriesSelectQueryDto } from '@commerce/categories/dto/request/categories-select-query.dto';
import type {
  ExchangeRatioLookupResponseDto,
  ExchangeRatioQueryDto,
} from '@commerce/exchange-rates/dto/request/exchange-ratio-query.dto';
import type { ImportableDeliveriesSelectQueryDto } from '@commerce/import-consignments/dto/request/importable-deliveries-select-query.dto';
import type { ImportChargesSelectQueryDto } from '@commerce/import-rules/dto/request/import-charges-select-query.dto';
import type { DeliverablePurchaseOrderItemsSelectQueryDto } from '@commerce/inbound-deliveries/dto/request/deliverable-purchase-order-items-select-query.dto';
import type { LotsSelectQueryDto } from '@commerce/inventory-item-lots/dto/request/lots-select-query.dto';
import type { QUANT_SELECT_MODES } from '@commerce/inventory-item-quants/dto/request/quants-select-query.dto';
import type { SerialsSelectQueryDto } from '@commerce/inventory-item-serials/dto/request/serials-select-query.dto';
import {
  type INVENTORY_ITEM_SELECT_MODES,
  InventoryItemSelectModeValues,
} from '@commerce/inventory-items/dto/request/inventory-items-select-query.dto';
import type { InventoryItemUnitsResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-units-response.dto';
import type { LocationsSelectQueryDto } from '@commerce/locations/dto/request/locations-select-query.dto';
import type { COMPANY_SELECT_MODES, PERSON_SELECT_MODES } from '@commerce/parties/dto/request/parties-select-query.dto';
import type { PartyAddressSelectQueryDto } from '@commerce/parties/dto/request/party-address-select-query.dto';
import type { PARTY_COMMUNICATION_SELECT_MODES } from '@commerce/parties/dto/request/party-communication-select-query.dto';
import type { PartySelectQueryDto } from '@commerce/parties/dto/request/party-select-query.dto';
import type { PaymentTermsSelectQueryDto } from '@commerce/payment-terms/dto/request/payment-terms-select-query.dto';
import type { PropertyValuesSelectQueryDto } from '@commerce/properties/dto/request/property-values-select-query.dto';
import type { PurchaseOrderItemsSelectQueryDto } from '@commerce/purchase-orders/dto/request/purchase-order-items-select-query.dto';
import type { PurchaseOrderSelectQueryDto } from '@commerce/purchase-orders/dto/request/purchase-order-select-query.dto';
import type { PurchasingGroupsSelectQueryDto } from '@commerce/purchasing-groups/dto/request/purchasing-groups-select-query.dto';
import type { SUPPLIER_ITEM_SELECT_MODES } from '@commerce/supplier-items/dto/request/supplier-items-select-query.dto';
import {
  type SITE_SUPPLIER_SELECT_MODES,
  SiteSupplierSelectModeValues,
} from '@commerce/supplier-terms/dto/request/site-supplier-select-query.dto';
import {
  type SUPPLIER_SELECT_MODES,
  SupplierSelectModeValues,
} from '@commerce/suppliers/dto/request/suppliers-select-query.dto';
import type { TaxComponentsSelectQueryDto } from '@commerce/tax-components/dto/request/tax-components-select-query.dto';
import type { TaxGroupsSelectQueryDto } from '@commerce/tax-groups/dto/request/tax-groups-select-query.dto';
import type { TaxJurisdictionSelectQueryDto } from '@commerce/tax-jurisdictions/dto/request/tax-jurisdiction-select-query.dto';
import type { UOM_SELECT_MODES } from '@commerce/uom/dto/request/uom-select-query.dto';
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import {
  requestsAdditional,
  type SelectModeQueryOf,
  type SelectOptionsQueryDto,
  type SelectQueryResult,
} from '@vritti/api-sdk/select';
import { PurchasingOrgContextResolverService } from '@/context/purchasing-org-context/purchasing-org-context-resolver.service';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { type SiteTaxContext, SiteTaxContextService } from '@/owner-names/site-tax-context.service';
import type { INVENTORY_ITEM_MRP_SELECT_MODES } from '../dto/inventory-item-mrps-select-query.dto';
import type { OfferingVariantsSelectQueryDto } from '../dto/offering-variants-select-query.dto';
import type { OfferingsSelectQueryDto } from '../dto/offerings-select-query.dto';

// The workspace a picker's site must belong to
interface SiteWorkspace {
  siteId: string | undefined;
  legalEntityId: string | undefined;
  purchasingOrganizationId: string | undefined;
}

@Injectable()
export class SelectApiGatewayService {
  private readonly logger = new Logger(SelectApiGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteService: SiteDomainService,
    private readonly purchasingOrgContext: PurchasingOrgContextResolverService,
    private readonly ownerNames: OwnerNameService,
    private readonly siteTaxContexts: SiteTaxContextService,
  ) {}

  // Returns category options for select dropdowns
  selectCategories(query: CategoriesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.categories');
    return this.nats.send<SelectQueryResult>('commerce', 'select.categories', query);
  }

  // Returns an inventory item's lot options for select dropdowns
  selectInventoryItemLots(query: LotsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.inventoryItemLots');
    return this.nats.send<SelectQueryResult>('commerce', 'select.inventoryItemLots', query);
  }

  // Returns an inventory item's MRP options for select dropdowns
  selectInventoryItemMrps(
    query: SelectModeQueryOf<typeof INVENTORY_ITEM_MRP_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.inventoryItemMrps — ${query.mode}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.inventoryItemMrps', query);
  }

  // Returns an inventory item's quant options for select dropdowns
  selectInventoryItemQuants(query: SelectModeQueryOf<typeof QUANT_SELECT_MODES>): Promise<SelectQueryResult> {
    this.logger.log(`select.inventoryItemQuants — ${query.mode}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.inventoryItemQuants', query);
  }

  // Returns an inventory item's serial options for select dropdowns
  selectInventoryItemSerials(query: SerialsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.inventoryItemSerials');
    return this.nats.send<SelectQueryResult>('commerce', 'select.inventoryItemSerials', query);
  }

  // Returns the units a quantity of the item can be entered in, with their ratios to its primary unit
  findInventoryItemUnits(inventoryItemId: string): Promise<InventoryItemUnitsResponseDto> {
    this.logger.log(`select.inventoryItemUnits — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send<InventoryItemUnitsResponseDto>('commerce', 'select.inventoryItemUnits', { inventoryItemId });
  }

  // Returns inventory item options for select dropdowns; with a site named, only those it carries, each with its stock
  // and levels there, only those it does not carry yet, or each one's free stock there; in quotation mode those a
  // quotation can take another line for
  async selectInventoryItems(
    query: SelectModeQueryOf<typeof INVENTORY_ITEM_SELECT_MODES>,
    workspace: SiteWorkspace,
  ): Promise<SelectQueryResult> {
    if (
      query.mode === InventoryItemSelectModeValues.AT_SITE ||
      query.mode === InventoryItemSelectModeValues.FOR_SUPPLIER
    ) {
      await this.assertSiteInWorkspace(query.atSiteId, workspace, 'atSiteId');
    } else if (query.mode === InventoryItemSelectModeValues.PLAIN) {
      if (query.notAtSiteId) {
        await this.assertSiteInWorkspace(query.notAtSiteId, workspace, 'notAtSiteId');
      }
      if (query.atSiteId) {
        await this.assertSiteInWorkspace(query.atSiteId, workspace, 'atSiteId');
      }
      if (query.stockAtSiteId) {
        await this.assertSiteInWorkspace(query.stockAtSiteId, workspace, 'stockAtSiteId');
      }
    }
    this.logger.log(`select.inventoryItems — ${query.mode}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.inventoryItems', query);
  }

  // Returns offering options for select dropdowns
  selectOfferings(query: OfferingsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.offerings');
    return this.nats.send<SelectQueryResult>('commerce', 'select.offerings', query);
  }

  // Returns offering variant options for select dropdowns
  selectOfferingVariants(query: OfferingVariantsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.offeringVariants');
    return this.nats.send<SelectQueryResult>('commerce', 'select.offeringVariants', query);
  }

  // Returns active property options for select dropdowns
  selectProperties(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.properties');
    return this.nats.send<SelectQueryResult>('commerce', 'select.properties', query);
  }

  // Returns the values of one property as options for select dropdowns
  selectPropertyValues(query: PropertyValuesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.propertyValues — propertyId: ${query.propertyId}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.propertyValues', query);
  }

  // Returns the numbers one property offers as options for select dropdowns
  selectPropertyAllowedNumbers(query: PropertyValuesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.propertyAllowedNumbers — propertyId: ${query.propertyId}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.propertyAllowedNumbers', query);
  }

  // Returns catalog options for select dropdowns
  selectCatalogs(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('org.catalogs.select');
    return this.nats.send<SelectQueryResult>('commerce', 'org.catalogs.select', query);
  }

  // Returns POS terminal options for select dropdowns
  selectPosTerminals(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.posTerminals');
    return this.nats.send<SelectQueryResult>('commerce', 'select.posTerminals', query);
  }

  // Returns the line options of one purchase order for select dropdowns
  selectPurchaseOrderItems(query: PurchaseOrderItemsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.purchaseOrderItems');
    return this.nats.send<SelectQueryResult>('commerce', 'select.purchaseOrderItems', query);
  }

  // Returns the announced inbound deliveries a goods receipt can be created from
  selectReceivableInboundDeliveries(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.receivableInboundDeliveries');
    return this.nats.send<SelectQueryResult>('commerce', 'select.receivableInboundDeliveries', query);
  }

  // Returns the inbound deliveries of a site an import consignment can carry
  selectImportableInboundDeliveries(query: ImportableDeliveriesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.importableInboundDeliveries — site: ${query.siteId}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.importableInboundDeliveries', query);
  }

  // Returns import charge options for select dropdowns
  selectImportCharges(query: ImportChargesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.importCharges');
    return this.nats.send<SelectQueryResult>('commerce', 'select.importCharges', query);
  }

  // Returns the open purchase order lines that can still go on an inbound delivery
  selectDeliverablePurchaseOrderItems(query: DeliverablePurchaseOrderItemsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.deliverablePurchaseOrderItems');
    return this.nats.send<SelectQueryResult>('commerce', 'select.deliverablePurchaseOrderItems', query);
  }

  // Returns purchase order options for select dropdowns
  selectPurchaseOrders(query: PurchaseOrderSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.purchaseOrders');
    return this.nats.send<SelectQueryResult>('commerce', 'select.purchaseOrders', query);
  }

  // Returns purchase options of the workspace's sites for select dropdowns
  selectPurchases(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.purchases');
    return this.nats.send<SelectQueryResult>('commerce', 'select.purchases', query);
  }

  // Returns supplier item options for select dropdowns in the request's mode
  selectSupplierItems(query: SelectModeQueryOf<typeof SUPPLIER_ITEM_SELECT_MODES>): Promise<SelectQueryResult> {
    this.logger.log(`select.supplierItems — ${query.mode}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.supplierItems', query);
  }

  // Returns the options of the suppliers enrolled at the site for select dropdowns
  async selectSiteSuppliers(
    query: SelectModeQueryOf<typeof SITE_SUPPLIER_SELECT_MODES>,
    orgId: string,
    siteId: string,
  ): Promise<SelectQueryResult> {
    this.logger.log(`site.suppliers.select — ${query.mode}`);
    const result = await this.nats.send<SelectQueryResult>('commerce', 'site.suppliers.select', query);
    const priced =
      query.mode === SiteSupplierSelectModeValues.PRICED
        ? await this.withCatalogPrices(orgId, query, result, {
            receivingSiteId: siteId,
            inventoryItemId: query.pricedItemId,
            uomId: query.pricedUomId,
            quantity: query.pricedQuantity,
          })
        : result;
    return this.withSupplyingSites(orgId, query, priced);
  }

  // Returns payment term options for select dropdowns
  selectPaymentTerms(query: PaymentTermsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.paymentTerms');
    return this.nats.send<SelectQueryResult>('commerce', 'select.paymentTerms', query);
  }

  // Returns purchasing group options for select dropdowns, only the active ones unless includeInactive
  selectPurchasingGroups(query: PurchasingGroupsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.purchasingGroups');
    return this.nats.send<SelectQueryResult>('commerce', 'select.purchasingGroups', query);
  }

  // Returns storage type options for select dropdowns
  selectStorageTypes(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.storageTypes');
    return this.nats.send<SelectQueryResult>('commerce', 'select.storageTypes', query);
  }

  // Returns what one currency is worth in another on a day for a kind of document
  findExchangeRatio(query: ExchangeRatioQueryDto): Promise<ExchangeRatioLookupResponseDto> {
    this.logger.log(`select.exchangeRatio — ${query.fromCurrencyCode}/${query.toCurrencyCode} on ${query.onDate}`);
    return this.nats.send<ExchangeRatioLookupResponseDto>('commerce', 'select.exchangeRatio', query);
  }

  // Returns exchange rate type options for select dropdowns
  selectExchangeRateTypes(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.exchangeRateTypes');
    return this.nats.send<SelectQueryResult>('commerce', 'select.exchangeRateTypes', query);
  }

  // Returns active packaging type options for select dropdowns
  selectPackagingTypes(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.packagingTypes');
    return this.nats.send<SelectQueryResult>('commerce', 'select.packagingTypes', query);
  }

  // Returns exclusion group options for select dropdowns
  selectPriceExclusionGroups(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceExclusionGroups');
    return this.nats.send<SelectQueryResult>('commerce', 'select.priceExclusionGroups', query);
  }

  // Returns price list options for select dropdowns
  selectPriceLists(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceLists');
    return this.nats.send<SelectQueryResult>('commerce', 'select.priceLists', query);
  }

  // Returns price search sequence options for select dropdowns
  selectPriceSearchSequences(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceSearchSequences');
    return this.nats.send<SelectQueryResult>('commerce', 'select.priceSearchSequences', query);
  }

  // Returns price element options for select dropdowns
  selectPriceElements(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceElements');
    return this.nats.send<SelectQueryResult>('commerce', 'select.priceElements', query);
  }

  // Returns pricing scheme options for select dropdowns
  selectPricingSchemes(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.pricingSchemes');
    return this.nats.send<SelectQueryResult>('commerce', 'select.pricingSchemes', query);
  }

  // Returns tax class options for select dropdowns
  selectTaxClasses(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.taxClasses');
    return this.nats.send<SelectQueryResult>('commerce', 'select.taxClasses', query);
  }

  // Returns person (PERSON party) options for select dropdowns
  selectPeople(query: SelectModeQueryOf<typeof PERSON_SELECT_MODES>): Promise<SelectQueryResult> {
    this.logger.log(`select.people — ${query.mode}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.people', query);
  }

  // Returns company (COMPANY party) options for select dropdowns
  selectCompanies(query: SelectModeQueryOf<typeof COMPANY_SELECT_MODES>): Promise<SelectQueryResult> {
    this.logger.log(`select.companies — ${query.mode}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.companies', query);
  }

  // Returns tax registration options of a party for select dropdowns, optionally only active GSTIN/VAT ones
  selectPartyTaxRegistrations(query: PartySelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.partyTaxRegistrations');
    return this.nats.send<SelectQueryResult>('commerce', 'select.partyTaxRegistrations', query);
  }

  // Returns bank account options of a party for select dropdowns
  selectPartyBankAccounts(query: PartySelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.partyBankAccounts');
    return this.nats.send<SelectQueryResult>('commerce', 'select.partyBankAccounts', query);
  }

  // Returns a party's email or phone options, or those an order to a supplier may go to
  selectPartyCommunications(
    query: SelectModeQueryOf<typeof PARTY_COMMUNICATION_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.partyCommunications — mode: ${query.mode}, partyId: ${query.partyId}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.partyCommunications', query);
  }

  // Returns a party's active address options, each labelled with the address on one line
  selectPartyAddresses(query: PartyAddressSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.partyAddresses — partyId: ${query.partyId}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.partyAddresses', query);
  }

  // Returns tax-jurisdiction options for select dropdowns, only one country's when `country` is given
  selectTaxJurisdictions(query: TaxJurisdictionSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.taxJurisdictions');
    return this.nats.send<SelectQueryResult>('commerce', 'select.taxJurisdictions', query);
  }

  // Returns tax-component options for select dropdowns, only one country's when `country` is given
  selectTaxComponents(query: TaxComponentsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.taxComponents');
    return this.nats.send<SelectQueryResult>('commerce', 'select.taxComponents', query);
  }

  // Returns tax-group options for select dropdowns, only one country's when `country` is given
  selectTaxGroups(query: TaxGroupsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.taxGroups');
    return this.nats.send<SelectQueryResult>('commerce', 'select.taxGroups', query);
  }

  // Returns unit of measure options for select dropdowns
  selectUom(query: SelectModeQueryOf<typeof UOM_SELECT_MODES>): Promise<SelectQueryResult> {
    this.logger.log(`select.uom — ${query.mode}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.uom', query);
  }

  // Returns the standard list's measures and the organization's own as options, each under its key
  selectUomMeasures(query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.uomMeasures');
    return this.nats.send<SelectQueryResult>('commerce', 'select.uomMeasures', query);
  }

  // Returns supplier options in the request's mode, one for each job a picker does
  async selectSuppliers(
    query: SelectModeQueryOf<typeof SUPPLIER_SELECT_MODES>,
    orgId: string,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.suppliers — ${query.mode}`);
    const result = await this.nats.send<SelectQueryResult>(
      'commerce',
      'select.suppliers',
      query.mode === SupplierSelectModeValues.PRICED
        ? { ...query, siteTaxContexts: await this.supplyContextsOf(orgId, query.enrolledAtSiteId) }
        : query,
    );
    return this.withSupplyingSites(orgId, query, result);
  }

  // Returns location options, narrowed to one of the legal entity's sites when one is named
  selectLocations(query: LocationsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.locations — atSiteId: ${query.atSiteId ?? '-'}`);
    return this.nats.send<SelectQueryResult>('commerce', 'select.locations', query);
  }

  // Rejects a site the user is not working in: a site workspace may name only itself, a purchasing organization one of
  // the sites it buys for, a legal entity one of its sites
  private async assertSiteInWorkspace(siteId: string, workspace: SiteWorkspace, field: string): Promise<void> {
    if (workspace.purchasingOrganizationId) {
      return this.assertSiteInPurchasingOrg(siteId, workspace.purchasingOrganizationId, field);
    }
    if (!workspace.siteId) return this.assertSiteInLegalEntity(siteId, workspace.legalEntityId, field);
    if (siteId === workspace.siteId) return;
    throw new BadRequestException({
      label: 'Site Not In Workspace',
      detail: 'Only the site you are working in can be picked.',
      errors: [{ field, message: 'Not your site' }],
    });
  }

  // Rejects a site the purchasing organization the user is working in does not buy for
  private async assertSiteInPurchasingOrg(
    siteId: string,
    purchasingOrganizationId: string,
    field: string,
  ): Promise<void> {
    const sites = await this.purchasingOrgContext.resolveSiteContexts(purchasingOrganizationId);
    if (sites.some((site) => site.siteId === siteId)) return;
    throw new BadRequestException({
      label: 'Site Not In Purchasing Organization',
      detail: 'Only the sites the purchasing organization you are working in buys for can be picked.',
      errors: [{ field, message: 'Not one of its sites' }],
    });
  }

  // Rejects a site outside the legal entity the user is working in
  private async assertSiteInLegalEntity(
    siteId: string,
    legalEntityId: string | undefined,
    field: string,
  ): Promise<void> {
    const site = await this.siteService.findById(siteId);
    if (site.legalEntityId !== legalEntityId) {
      throw new BadRequestException({
        label: 'Site Not In Company',
        detail: 'Only the sites of the company you are working in can be picked.',
        errors: [{ field, message: 'Not one of your sites' }],
      });
    }
  }

  // What the site a supplier is picked for and our own sites that are suppliers buy and sell under, which commerce-service
  // lists and prices our own sites by
  private async supplyContextsOf(orgId: string, receivingSiteId: string): Promise<SiteTaxContext[]> {
    const supplyingSiteIds = await this.nats.send<string[]>('commerce', 'org.suppliers.findSupplyingSiteIds', {});
    return [...(await this.siteTaxContexts.require(orgId, [receivingSiteId, ...supplyingSiteIds])).values()];
  }

  // Fills the price of each supplier option that is one of our own sites, when the caller asked for prices: such a
  // supplier keeps no price of its own, so commerce-service prices the item from the catalog its company sells to
  // our other sites from, given both sites. One more call, made only when the page lists such a supplier
  private async withCatalogPrices(
    orgId: string,
    query: { additionalKeys?: string | string[] },
    result: SelectQueryResult,
    priced: { receivingSiteId: string; inventoryItemId: string; uomId: string; quantity?: number },
  ): Promise<SelectQueryResult> {
    if (!requestsAdditional(query, 'itemPrice')) return result;
    const supplyingSiteIds = [
      ...new Set(
        result.options.flatMap((option) => {
          const supplyingSiteId = option.additionals?.supplyingSiteId;
          return typeof supplyingSiteId === 'string' ? [supplyingSiteId] : [];
        }),
      ),
    ];
    if (supplyingSiteIds.length === 0) return result;
    const contexts = await this.siteTaxContexts.require(orgId, [priced.receivingSiteId, ...supplyingSiteIds]);
    const prices = await this.nats.send<{ supplyingSiteId: string; price: object | null; note: string | null }[]>(
      'commerce',
      'internalSupply.findCatalogPrices',
      {
        inventoryItemId: priced.inventoryItemId,
        uomId: priced.uomId,
        ...(priced.quantity === undefined ? {} : { quantity: priced.quantity }),
        receivingSite: contexts.get(priced.receivingSiteId),
        supplyingSites: supplyingSiteIds.map((siteId) => contexts.get(siteId)),
      },
    );
    const bySite = new Map(prices.map((price) => [price.supplyingSiteId, price]));
    return {
      ...result,
      options: result.options.map((option) => {
        const supplyingSiteId = option.additionals?.supplyingSiteId;
        const price = typeof supplyingSiteId === 'string' ? bySite.get(supplyingSiteId) : undefined;
        return price
          ? { ...option, additionals: { ...option.additionals, itemPrice: price.price, itemPriceNote: price.note } }
          : option;
      }),
    };
  }

  // Fills each supplier option's supplyingSite additional — an internal supplier's site, named, or null — when the
  // caller asked for it; commerce-service returns the site's id beside it
  private async withSupplyingSites(
    orgId: string,
    query: { additionalKeys?: string | string[] },
    result: SelectQueryResult,
  ): Promise<SelectQueryResult> {
    if (!requestsAdditional(query, 'supplyingSite')) return result;
    const named = await this.ownerNames.withSupplyingSites(
      orgId,
      result.options.map((option) => ({ supplyingSiteId: option.additionals?.supplyingSiteId as string | null })),
    );
    return {
      ...result,
      options: result.options.map((option, index) => ({
        ...option,
        additionals: { ...option.additionals, supplyingSite: named[index].supplyingSite },
      })),
    };
  }
}
