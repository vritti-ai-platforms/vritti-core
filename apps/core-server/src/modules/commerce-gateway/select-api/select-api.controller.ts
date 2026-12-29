import { CategoriesSelectQueryDto } from '@commerce/categories/dto/request/categories-select-query.dto';
import {
  type ExchangeRatioLookupResponseDto,
  ExchangeRatioQueryDto,
} from '@commerce/exchange-rates/dto/request/exchange-ratio-query.dto';
import { ImportableDeliveriesSelectQueryDto } from '@commerce/import-consignments/dto/request/importable-deliveries-select-query.dto';
import { ImportChargesSelectQueryDto } from '@commerce/import-rules/dto/request/import-charges-select-query.dto';
import { DeliverablePurchaseOrderItemsSelectQueryDto } from '@commerce/inbound-deliveries/dto/request/deliverable-purchase-order-items-select-query.dto';
import { LotsSelectQueryDto } from '@commerce/inventory-item-lots/dto/request/lots-select-query.dto';
import { QUANT_SELECT_MODES } from '@commerce/inventory-item-quants/dto/request/quants-select-query.dto';
import { SerialsSelectQueryDto } from '@commerce/inventory-item-serials/dto/request/serials-select-query.dto';
import { INVENTORY_ITEM_SELECT_MODES } from '@commerce/inventory-items/dto/request/inventory-items-select-query.dto';
import { InventoryItemUnitsResponseDto } from '@commerce/inventory-items/dto/response/inventory-item-units-response.dto';
import { LocationsSelectQueryDto } from '@commerce/locations/dto/request/locations-select-query.dto';
import { COMPANY_SELECT_MODES, PERSON_SELECT_MODES } from '@commerce/parties/dto/request/parties-select-query.dto';
import { PartyAddressSelectQueryDto } from '@commerce/parties/dto/request/party-address-select-query.dto';
import { PARTY_COMMUNICATION_SELECT_MODES } from '@commerce/parties/dto/request/party-communication-select-query.dto';
import { PartySelectQueryDto } from '@commerce/parties/dto/request/party-select-query.dto';
import { PaymentTermsSelectQueryDto } from '@commerce/payment-terms/dto/request/payment-terms-select-query.dto';
import { PropertyValuesSelectQueryDto } from '@commerce/properties/dto/request/property-values-select-query.dto';
import { PurchaseOrderItemsSelectQueryDto } from '@commerce/purchase-orders/dto/request/purchase-order-items-select-query.dto';
import { PurchaseOrderSelectQueryDto } from '@commerce/purchase-orders/dto/request/purchase-order-select-query.dto';
import { PurchasingGroupsSelectQueryDto } from '@commerce/purchasing-groups/dto/request/purchasing-groups-select-query.dto';
import { SUPPLIER_ITEM_SELECT_MODES } from '@commerce/supplier-items/dto/request/supplier-items-select-query.dto';
import { SITE_SUPPLIER_SELECT_MODES } from '@commerce/supplier-terms/dto/request/site-supplier-select-query.dto';
import { SUPPLIER_SELECT_MODES } from '@commerce/suppliers/dto/request/suppliers-select-query.dto';
import { TaxComponentsSelectQueryDto } from '@commerce/tax-components/dto/request/tax-components-select-query.dto';
import { TaxGroupsSelectQueryDto } from '@commerce/tax-groups/dto/request/tax-groups-select-query.dto';
import { TaxJurisdictionSelectQueryDto } from '@commerce/tax-jurisdictions/dto/request/tax-jurisdiction-select-query.dto';
import { UOM_SELECT_MODES } from '@commerce/uom/dto/request/uom-select-query.dto';
import { Controller, Get, Logger, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import {
  ApiSelectModes,
  SelectModeQuery,
  type SelectModeQueryOf,
  SelectOptionsQueryDto,
  type SelectQueryResult,
} from '@vritti/api-sdk/select';
import { SessionTypeValues } from '@/db/schema';
import { LegalEntityId, OrgId, PurchasingOrgId, SiteId } from '@/security/decorators';
import {
  ApiCatalogsSelect,
  ApiCategoriesSelect,
  ApiDeliverablePurchaseOrderItemsSelect,
  ApiExchangeRateTypesSelect,
  ApiExchangeRatioLookup,
  ApiImportableInboundDeliveriesSelect,
  ApiImportChargesSelect,
  ApiInventoryItemLotsSelect,
  ApiInventoryItemMrpsSelect,
  ApiInventoryItemQuantsSelect,
  ApiInventoryItemSerialsSelect,
  ApiInventoryItemsSelect,
  ApiInventoryItemUnits,
  ApiLocationsSelect,
  ApiOfferingsSelect,
  ApiOfferingVariantsSelect,
  ApiPackagingTypesSelect,
  ApiPartyAddressesSelect,
  ApiPartyCommunicationsSelect,
  ApiPaymentTermsSelect,
  ApiPosTerminalsSelect,
  ApiPriceElementsSelect,
  ApiPriceExclusionGroupsSelect,
  ApiPriceListsSelect,
  ApiPriceSearchSequencesSelect,
  ApiPricingSchemesSelect,
  ApiPropertiesSelect,
  ApiPropertyAllowedNumbersSelect,
  ApiPropertyValuesSelect,
  ApiPurchaseOrderItemsSelect,
  ApiPurchaseOrdersSelect,
  ApiPurchasesSelect,
  ApiPurchasingGroupsSelect,
  ApiReceivableInboundDeliveriesSelect,
  ApiSiteSuppliersSelect,
  ApiStorageTypesSelect,
  ApiSupplierItemsSelect,
  ApiSuppliersSelect,
  ApiTaxClassesSelect,
  ApiTaxComponentsSelect,
  ApiTaxGroupsSelect,
  ApiTaxJurisdictionsSelect,
  ApiUomMeasuresSelect,
  ApiUomSelect,
} from './docs/select-api.docs';
import { INVENTORY_ITEM_MRP_SELECT_MODES } from './dto/inventory-item-mrps-select-query.dto';
import { OfferingVariantsSelectQueryDto } from './dto/offering-variants-select-query.dto';
import { OfferingsSelectQueryDto } from './dto/offerings-select-query.dto';
import { SelectApiGatewayService } from './services/select-api-gateway.service';

@ApiTags('Commerce - Select')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB, SessionTypeValues.MOBILE)
@Controller('select-api')
export class SelectApiController {
  private readonly logger = new Logger(SelectApiController.name);

  constructor(private readonly service: SelectApiGatewayService) {}

  // Returns category options for select dropdowns
  @Get('categories')
  @ApiCategoriesSelect()
  selectCategories(@Query() query: CategoriesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/categories');
    return this.service.selectCategories(query);
  }

  // Returns an inventory item's lot options for select dropdowns
  @Get('inventory-item-lots')
  @ApiInventoryItemLotsSelect()
  selectInventoryItemLots(@Query() query: LotsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/inventory-item-lots');
    return this.service.selectInventoryItemLots(query);
  }

  // Returns an inventory item's MRP options for select dropdowns
  @Get('inventory-item-mrps')
  @ApiInventoryItemMrpsSelect()
  @ApiSelectModes(INVENTORY_ITEM_MRP_SELECT_MODES)
  selectInventoryItemMrps(
    @SelectModeQuery(INVENTORY_ITEM_MRP_SELECT_MODES) query: SelectModeQueryOf<typeof INVENTORY_ITEM_MRP_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/inventory-item-mrps');
    return this.service.selectInventoryItemMrps(query);
  }

  // Returns an inventory item's quant options for select dropdowns
  @Get('inventory-item-quants')
  @ApiInventoryItemQuantsSelect()
  @ApiSelectModes(QUANT_SELECT_MODES)
  selectInventoryItemQuants(
    @SelectModeQuery(QUANT_SELECT_MODES) query: SelectModeQueryOf<typeof QUANT_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/inventory-item-quants');
    return this.service.selectInventoryItemQuants(query);
  }

  // Returns an inventory item's serial options for select dropdowns
  @Get('inventory-item-serials')
  @ApiInventoryItemSerialsSelect()
  selectInventoryItemSerials(@Query() query: SerialsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/inventory-item-serials');
    return this.service.selectInventoryItemSerials(query);
  }

  // Returns the units a quantity of the item can be entered in, with their ratios to its primary unit
  @Get('inventory-items/:id/units')
  @ApiInventoryItemUnits()
  findInventoryItemUnits(@Param('id', new ParseUUIDPipe()) id: string): Promise<InventoryItemUnitsResponseDto> {
    this.logger.log(`GET /commerce-api/select-api/inventory-items/${id}/units`);
    return this.service.findInventoryItemUnits(id);
  }

  // Returns inventory item options for select dropdowns, only those with, or without, stock levels at a site when one is
  // named
  @Get('inventory-items')
  @ApiInventoryItemsSelect()
  @ApiSelectModes(INVENTORY_ITEM_SELECT_MODES)
  selectInventoryItems(
    @SelectModeQuery(INVENTORY_ITEM_SELECT_MODES) query: SelectModeQueryOf<typeof INVENTORY_ITEM_SELECT_MODES>,
    @SiteId() siteId: string | undefined,
    @LegalEntityId() legalEntityId: string | undefined,
    @PurchasingOrgId() purchasingOrganizationId: string | undefined,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/inventory-items');
    return this.service.selectInventoryItems(query, { siteId, legalEntityId, purchasingOrganizationId });
  }

  // Returns location options for select dropdowns, only one of the legal entity's sites' when `atSiteId` is given
  @Get('locations')
  @ApiLocationsSelect()
  selectLocations(@Query() query: LocationsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/locations');
    return this.service.selectLocations(query);
  }

  // Returns offering options for select dropdowns
  @Get('offerings')
  @ApiOfferingsSelect()
  selectOfferings(@Query() query: OfferingsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/offerings');
    return this.service.selectOfferings(query);
  }

  // Returns offering variant options for select dropdowns
  @Get('offering-variants')
  @ApiOfferingVariantsSelect()
  selectOfferingVariants(@Query() query: OfferingVariantsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/offering-variants');
    return this.service.selectOfferingVariants(query);
  }

  // Returns active property options for select dropdowns
  @Get('properties')
  @ApiPropertiesSelect()
  selectProperties(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/properties');
    return this.service.selectProperties(query);
  }

  // Returns the values of one property as options for select dropdowns
  @Get('property-values')
  @ApiPropertyValuesSelect()
  selectPropertyValues(@Query() query: PropertyValuesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/property-values');
    return this.service.selectPropertyValues(query);
  }

  // Returns the numbers one property offers as options for select dropdowns
  @Get('property-allowed-numbers')
  @ApiPropertyAllowedNumbersSelect()
  selectPropertyAllowedNumbers(@Query() query: PropertyValuesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/property-allowed-numbers');
    return this.service.selectPropertyAllowedNumbers(query);
  }

  // Returns catalog options for select dropdowns
  @Get('catalogs')
  @ApiCatalogsSelect()
  selectCatalogs(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/catalogs');
    return this.service.selectCatalogs(query);
  }

  // Returns POS terminal options for select dropdowns
  @Get('pos-terminals')
  @ApiPosTerminalsSelect()
  selectPosTerminals(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/pos-terminals');
    return this.service.selectPosTerminals(query);
  }

  // Returns the line options of one purchase order for select dropdowns
  @Get('purchase-order-items')
  @ApiPurchaseOrderItemsSelect()
  selectPurchaseOrderItems(@Query() query: PurchaseOrderItemsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/purchase-order-items');
    return this.service.selectPurchaseOrderItems(query);
  }

  // Returns the announced inbound deliveries a goods receipt can be created from
  @Get('receivable-inbound-deliveries')
  @ApiReceivableInboundDeliveriesSelect()
  selectReceivableInboundDeliveries(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/receivable-inbound-deliveries');
    return this.service.selectReceivableInboundDeliveries(query);
  }

  // Returns the inbound deliveries of a site an import consignment can carry
  @Get('importable-inbound-deliveries')
  @ApiImportableInboundDeliveriesSelect()
  selectImportableInboundDeliveries(@Query() query: ImportableDeliveriesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/importable-inbound-deliveries');
    return this.service.selectImportableInboundDeliveries(query);
  }

  // Returns import charge options for select dropdowns
  @Get('import-charges')
  @ApiImportChargesSelect()
  selectImportCharges(@Query() query: ImportChargesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/import-charges');
    return this.service.selectImportCharges(query);
  }

  // Returns the open purchase order lines that can still go on an inbound delivery
  @Get('deliverable-purchase-order-items')
  @ApiDeliverablePurchaseOrderItemsSelect()
  selectDeliverablePurchaseOrderItems(
    @Query() query: DeliverablePurchaseOrderItemsSelectQueryDto,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/deliverable-purchase-order-items');
    return this.service.selectDeliverablePurchaseOrderItems(query);
  }

  // Returns purchase order options for select dropdowns
  @Get('purchase-orders')
  @ApiPurchaseOrdersSelect()
  selectPurchaseOrders(@Query() query: PurchaseOrderSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/purchase-orders');
    return this.service.selectPurchaseOrders(query);
  }

  // Returns purchase options of the workspace's sites for select dropdowns
  @Get('purchases')
  @ApiPurchasesSelect()
  selectPurchases(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/purchases');
    return this.service.selectPurchases(query);
  }

  // Returns supplier item options for select dropdowns: priced with the price in force, plain only one supplier's items
  @Get('supplier-items')
  @ApiSupplierItemsSelect()
  @ApiSelectModes(SUPPLIER_ITEM_SELECT_MODES)
  selectSupplierItems(
    @SelectModeQuery(SUPPLIER_ITEM_SELECT_MODES) query: SelectModeQueryOf<typeof SUPPLIER_ITEM_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/supplier-items');
    return this.service.selectSupplierItems(query);
  }

  // Returns supplier options for select dropdowns in the request's mode, one for each job a picker does
  @Get('suppliers')
  @ApiSuppliersSelect()
  @ApiSelectModes(SUPPLIER_SELECT_MODES)
  selectSuppliers(
    @SelectModeQuery(SUPPLIER_SELECT_MODES) query: SelectModeQueryOf<typeof SUPPLIER_SELECT_MODES>,
    @OrgId() orgId: string,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/suppliers');
    return this.service.selectSuppliers(query, orgId);
  }

  // Returns the options of the suppliers enrolled at the site for select dropdowns
  @Get('site-suppliers')
  @ApiSiteSuppliersSelect()
  @ApiSelectModes(SITE_SUPPLIER_SELECT_MODES)
  selectSiteSuppliers(
    @SelectModeQuery(SITE_SUPPLIER_SELECT_MODES) query: SelectModeQueryOf<typeof SITE_SUPPLIER_SELECT_MODES>,
    @OrgId() orgId: string,
    @SiteId() siteId: string,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/site-suppliers');
    return this.service.selectSiteSuppliers(query, orgId, siteId);
  }

  // Returns payment term options for select dropdowns
  @Get('payment-terms')
  @ApiPaymentTermsSelect()
  selectPaymentTerms(@Query() query: PaymentTermsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/payment-terms');
    return this.service.selectPaymentTerms(query);
  }

  // Returns purchasing group options for select dropdowns, only the active ones unless includeInactive
  @Get('purchasing-groups')
  @ApiPurchasingGroupsSelect()
  selectPurchasingGroups(@Query() query: PurchasingGroupsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/purchasing-groups');
    return this.service.selectPurchasingGroups(query);
  }

  // Returns storage type options for select dropdowns
  @Get('storage-types')
  @ApiStorageTypesSelect()
  selectStorageTypes(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/storage-types');
    return this.service.selectStorageTypes(query);
  }

  // Returns what one currency is worth in another on a day for a kind of document, by the organization's exchange rates
  @Get('exchange-ratio')
  @ApiExchangeRatioLookup()
  findExchangeRatio(@Query() query: ExchangeRatioQueryDto): Promise<ExchangeRatioLookupResponseDto> {
    this.logger.log('GET /commerce-api/select-api/exchange-ratio');
    return this.service.findExchangeRatio(query);
  }

  // Returns exchange rate type options for select dropdowns
  @Get('exchange-rate-types')
  @ApiExchangeRateTypesSelect()
  selectExchangeRateTypes(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/exchange-rate-types');
    return this.service.selectExchangeRateTypes(query);
  }

  // Returns active packaging type options for select dropdowns
  @Get('packaging-types')
  @ApiPackagingTypesSelect()
  selectPackagingTypes(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/packaging-types');
    return this.service.selectPackagingTypes(query);
  }

  // Returns price list options for select dropdowns
  @Get('price-exclusion-groups')
  @ApiPriceExclusionGroupsSelect()
  selectPriceExclusionGroups(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/price-exclusion-groups');
    return this.service.selectPriceExclusionGroups(query);
  }

  @Get('price-lists')
  @ApiPriceListsSelect()
  selectPriceLists(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/price-lists');
    return this.service.selectPriceLists(query);
  }

  // Returns price search sequence options for select dropdowns
  @Get('price-search-sequences')
  @ApiPriceSearchSequencesSelect()
  selectPriceSearchSequences(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/price-search-sequences');
    return this.service.selectPriceSearchSequences(query);
  }

  // Returns price element options for select dropdowns
  @Get('price-elements')
  @ApiPriceElementsSelect()
  selectPriceElements(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/price-elements');
    return this.service.selectPriceElements(query);
  }

  // Returns pricing scheme options for select dropdowns
  @Get('pricing-schemes')
  @ApiPricingSchemesSelect()
  selectPricingSchemes(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/pricing-schemes');
    return this.service.selectPricingSchemes(query);
  }

  // Returns tax class options for select dropdowns
  @Get('tax-classes')
  @ApiTaxClassesSelect()
  selectTaxClasses(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/tax-classes');
    return this.service.selectTaxClasses(query);
  }

  // Returns person (PERSON party) options for select dropdowns
  @Get('people')
  @ApiSelectModes(PERSON_SELECT_MODES)
  selectPeople(
    @SelectModeQuery(PERSON_SELECT_MODES) query: SelectModeQueryOf<typeof PERSON_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/people');
    return this.service.selectPeople(query);
  }

  // Returns company (COMPANY party) options for select dropdowns
  @Get('companies')
  @ApiSelectModes(COMPANY_SELECT_MODES)
  selectCompanies(
    @SelectModeQuery(COMPANY_SELECT_MODES) query: SelectModeQueryOf<typeof COMPANY_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/companies');
    return this.service.selectCompanies(query);
  }

  // Returns the active tax registration options of a party for select dropdowns
  @Get('party-tax-registrations')
  selectPartyTaxRegistrations(@Query() query: PartySelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/party-tax-registrations');
    return this.service.selectPartyTaxRegistrations(query);
  }

  // Returns bank account options of a party for select dropdowns
  @Get('party-bank-accounts')
  selectPartyBankAccounts(@Query() query: PartySelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/party-bank-accounts');
    return this.service.selectPartyBankAccounts(query);
  }

  // Returns a party's email or phone options for select dropdowns, or those an order to a supplier may go to
  @Get('party-communications')
  @ApiPartyCommunicationsSelect()
  @ApiSelectModes(PARTY_COMMUNICATION_SELECT_MODES)
  selectPartyCommunications(
    @SelectModeQuery(PARTY_COMMUNICATION_SELECT_MODES)
    query: SelectModeQueryOf<typeof PARTY_COMMUNICATION_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/party-communications');
    return this.service.selectPartyCommunications(query);
  }

  // Returns a party's active address options for select dropdowns, each labelled with the address on one line
  @Get('party-addresses')
  @ApiPartyAddressesSelect()
  selectPartyAddresses(@Query() query: PartyAddressSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/party-addresses');
    return this.service.selectPartyAddresses(query);
  }

  // Returns tax-jurisdiction options for select dropdowns, only one country's when `country` is given
  @Get('tax-jurisdictions')
  @ApiTaxJurisdictionsSelect()
  selectTaxJurisdictions(@Query() query: TaxJurisdictionSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/tax-jurisdictions');
    return this.service.selectTaxJurisdictions(query);
  }

  // Returns tax-component options for select dropdowns, only one country's when `country` is given
  @Get('tax-components')
  @ApiTaxComponentsSelect()
  selectTaxComponents(@Query() query: TaxComponentsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/tax-components');
    return this.service.selectTaxComponents(query);
  }

  // Returns tax-group options for select dropdowns, only one country's when `country` is given
  @Get('tax-groups')
  @ApiTaxGroupsSelect()
  selectTaxGroups(@Query() query: TaxGroupsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/tax-groups');
    return this.service.selectTaxGroups(query);
  }

  // Returns unit of measure options for select dropdowns
  @Get('uom')
  @ApiUomSelect()
  @ApiSelectModes(UOM_SELECT_MODES)
  selectUom(
    @SelectModeQuery(UOM_SELECT_MODES) query: SelectModeQueryOf<typeof UOM_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/uom');
    return this.service.selectUom(query);
  }

  // Returns the standard list's measures and the organization's own as options, each under its key
  @Get('uom-measures')
  @ApiUomMeasuresSelect()
  selectUomMeasures(@Query() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('GET /commerce-api/select-api/uom-measures');
    return this.service.selectUomMeasures(query);
  }
}
