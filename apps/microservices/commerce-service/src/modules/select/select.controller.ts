import { CategoriesSelectQueryDto } from '@domain/categories/dto/request/categories-select-query.dto';
import { CategoriesDomainService } from '@domain/categories/services/categories.service';
import { ExchangeRatioQueryDto } from '@domain/exchange-rates/dto/request/exchange-ratio-query.dto';
import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import { ImportChargesDomainService } from '@domain/import-rules/services/import-charges.service';
import { DeliverablePurchaseOrderItemsSelectQueryDto } from '@domain/inbound-deliveries/dto/request/deliverable-purchase-order-items-select-query.dto';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemLotsDomainService } from '@domain/inventory-item-lots/services/inventory-item-lots.service';
import { INVENTORY_ITEM_MRP_SELECT_MODES } from '@domain/inventory-item-mrps/dto/request/inventory-item-mrps-select-query.dto';
import { InventoryItemMrpsDomainService } from '@domain/inventory-item-mrps/services/inventory-item-mrps.service';
import { QUANT_SELECT_MODES } from '@domain/inventory-item-quants/dto/request/inventory-item-quants-select-query.dto';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { InventoryItemSerialsDomainService } from '@domain/inventory-item-serials/services/inventory-item-serials.service';
import { LocationsDomainService } from '@domain/locations/services/locations.service';
import { OfferingVariantsDomainService } from '@domain/offering-variants/services/offering-variants.service';
import { OfferingsDomainService } from '@domain/offerings/services/offerings.service';
import { PackagingTypesDomainService } from '@domain/packaging-types/services/packaging-types.service';
import { COMPANY_SELECT_MODES, PERSON_SELECT_MODES } from '@domain/parties/dto/request/parties-select-query.dto';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { PartyAddressesDomainService } from '@domain/party-addresses/services/party-addresses.service';
import { PartyBankAccountsDomainService } from '@domain/party-bank-accounts/services/party-bank-accounts.service';
import { PARTY_COMMUNICATION_SELECT_MODES } from '@domain/party-communications/dto/request/party-communications-select-query.dto';
import { PartyCommunicationsDomainService } from '@domain/party-communications/services/party-communications.service';
import { PartyRelationshipsDomainService } from '@domain/party-relationships/services/party-relationships.service';
import { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import { PosTerminalsDomainService } from '@domain/pos-terminals/services/pos-terminals.service';
import { PriceElementsDomainService } from '@domain/price-elements/services/price-elements.service';
import { PriceExclusionGroupsDomainService } from '@domain/price-exclusion-groups/services/price-exclusion-groups.service';
import { PriceListsDomainService } from '@domain/price-lists/services/price-lists.service';
import { PriceSearchSequencesDomainService } from '@domain/price-search-sequences/services/price-search-sequences.service';
import { PricingSchemesDomainService } from '@domain/pricing-schemes/services/pricing-schemes.service';
import { PropertiesDomainService } from '@domain/properties/services/properties.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { PurchasesDomainService } from '@domain/purchases/services/purchases.service';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { StorageTypesDomainService } from '@domain/storage-types/services/storage-types.service';
import { TaxClassesDomainService } from '@domain/tax-classes/services/tax-classes.service';
import { TaxComponentsDomainService } from '@domain/tax-components/services/tax-components.service';
import { TaxGroupsDomainService } from '@domain/tax-groups/services/tax-groups.service';
import { TaxJurisdictionsDomainService } from '@domain/tax-jurisdictions/services/tax-jurisdictions.service';
import { UOM_SELECT_MODES } from '@domain/uom/dto/request/uom-select-query.dto';
import { UomMeasuresDomainService } from '@domain/uom/services/uom-measures.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SelectModePayload } from '@vritti/api-sdk/nats';
import { type SelectModeQueryOf, SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import type { NatsHeaders, NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { ExchangeRatio } from '@/db/schema';
import type { InventoryItemUnitsDto } from './dto/entity/inventory-item-units.dto';
import { ImportChargesSelectQueryDto } from './dto/request/import-charges-select-query.dto';
import { ImportableDeliveriesSelectQueryDto } from './dto/request/importable-deliveries-select-query.dto';
import { InventoryItemLotsSelectQueryDto } from './dto/request/inventory-item-lots-select-query.dto';
import { InventoryItemSerialsSelectQueryDto } from './dto/request/inventory-item-serials-select-query.dto';
import { InventoryItemUnitsQueryDto } from './dto/request/inventory-item-units-query.dto';
import { INVENTORY_ITEM_SELECT_MODES } from './dto/request/inventory-items-select-query.dto';
import { LocationsSelectQueryDto } from './dto/request/locations-select-query.dto';
import { OfferingVariantsSelectQueryDto } from './dto/request/offering-variants-select-query.dto';
import { OfferingsSelectQueryDto } from './dto/request/offerings-select-query.dto';
import { PartySelectQueryDto } from './dto/request/party-select-query.dto';
import { PaymentTermsSelectQueryDto } from './dto/request/payment-terms-select-query.dto';
import { PropertyValuesSelectQueryDto } from './dto/request/property-values-select-query.dto';
import { PurchaseOrderItemsSelectQueryDto } from './dto/request/purchase-order-items-select-query.dto';
import { PurchaseOrdersSelectQueryDto } from './dto/request/purchase-orders-select-query.dto';
import { PurchasingGroupsSelectQueryDto } from './dto/request/purchasing-groups-select-query.dto';
import { SUPPLIER_ITEM_SELECT_MODES } from './dto/request/supplier-items-select-query.dto';
import { SUPPLIER_SELECT_MODES } from './dto/request/suppliers-select-query.dto';
import { TaxComponentsSelectQueryDto } from './dto/request/tax-components-select-query.dto';
import { TaxGroupsSelectQueryDto } from './dto/request/tax-groups-select-query.dto';
import { TaxJurisdictionsSelectQueryDto } from './dto/request/tax-jurisdictions-select-query.dto';
import { InventoryItemUnitsService } from './services/inventory-item-units.service';
import { PurchasingPickersService } from './services/purchasing-pickers.service';
import { UnitPickersService } from './services/unit-pickers.service';

@Controller()
export class SelectController {
  private readonly logger = new Logger(SelectController.name);

  constructor(
    private readonly categoriesService: CategoriesDomainService,
    private readonly offeringsService: OfferingsDomainService,
    private readonly offeringVariantsService: OfferingVariantsDomainService,
    private readonly uomMeasuresService: UomMeasuresDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly locationsService: LocationsDomainService,
    private readonly inventoryItemLotsService: InventoryItemLotsDomainService,
    private readonly inventoryItemMrpsService: InventoryItemMrpsDomainService,
    private readonly inventoryItemQuantsService: InventoryItemQuantsDomainService,
    private readonly inventoryItemSerialsService: InventoryItemSerialsDomainService,
    private readonly posTerminalsService: PosTerminalsDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly inboundDeliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly inboundDeliveriesService: InboundDeliveriesDomainService,
    private readonly importChargesService: ImportChargesDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchasesService: PurchasesDomainService,
    private readonly purchasingGroupsService: PurchasingGroupsDomainService,
    private readonly partyCommunicationsService: PartyCommunicationsDomainService,
    private readonly partyAddressesService: PartyAddressesDomainService,
    private readonly priceExclusionGroupsService: PriceExclusionGroupsDomainService,
    private readonly priceListsService: PriceListsDomainService,
    private readonly priceSearchSequencesService: PriceSearchSequencesDomainService,
    private readonly priceElementsService: PriceElementsDomainService,
    private readonly pricingSchemesService: PricingSchemesDomainService,
    private readonly taxClassesService: TaxClassesDomainService,
    private readonly paymentTermsService: PaymentTermsDomainService,
    private readonly storageTypesService: StorageTypesDomainService,
    private readonly propertiesService: PropertiesDomainService,
    private readonly packagingTypesService: PackagingTypesDomainService,
    private readonly exchangeRatesService: ExchangeRatesDomainService,
    private readonly taxComponentsService: TaxComponentsDomainService,
    private readonly taxGroupsService: TaxGroupsDomainService,
    private readonly taxJurisdictionsService: TaxJurisdictionsDomainService,
    private readonly partyBankAccountsService: PartyBankAccountsDomainService,
    readonly _partyRelationshipsService: PartyRelationshipsDomainService,
    private readonly purchasingPickersService: PurchasingPickersService,
    private readonly inventoryItemUnitsService: InventoryItemUnitsService,
    private readonly unitPickersService: UnitPickersService,
  ) {}

  // Returns paginated category options for the select component
  @MessagePattern({ cmd: 'select.categories' })
  async categories(@Payload() data: CategoriesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.categories');
    return this.categoriesService.findForSelect(data);
  }

  // Returns paginated inventory item options for the select component in the request's mode: plain, a site's items with
  // their stock there valued in the site's legal entity's currency, or those for a supplier at the site
  @MessagePattern({ cmd: 'select.inventoryItems' })
  inventoryItems(
    @SelectModePayload(INVENTORY_ITEM_SELECT_MODES) query: SelectModeQueryOf<typeof INVENTORY_ITEM_SELECT_MODES>,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.inventoryItems — ${query.mode}`);
    return this.purchasingPickersService.findInventoryItems(query, sites);
  }

  // Returns the units a quantity of the item can be entered in, with their ratios to its primary unit
  @MessagePattern({ cmd: 'select.inventoryItemUnits' })
  inventoryItemUnits(@Payload() data: InventoryItemUnitsQueryDto): Promise<InventoryItemUnitsDto> {
    this.logger.log(`select.inventoryItemUnits — inventoryItemId: ${data.inventoryItemId}`);
    return this.inventoryItemUnitsService.findUnits(data.inventoryItemId);
  }

  // Returns paginated offering options for the select component
  @MessagePattern({ cmd: 'select.offerings' })
  async offerings(@Payload() query: OfferingsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.offerings');
    return this.offeringsService.findForSelect(query);
  }

  // Returns paginated offering variant options for the select component
  @MessagePattern({ cmd: 'select.offeringVariants' })
  async offeringVariants(@Payload() data: OfferingVariantsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.offeringVariants — offeringId: ${data.offeringId ?? 'all'}`);
    return this.offeringVariantsService.findForSelect(data);
  }

  // Returns paginated UOM options for the select component, or an item's units with their size against its primary unit
  @MessagePattern({ cmd: 'select.uom' })
  uom(
    @SelectModePayload(UOM_SELECT_MODES) query: SelectModeQueryOf<typeof UOM_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.uom — ${query.mode}`);
    return this.unitPickersService.findForSelect(query);
  }

  // Returns the standard list's measures and the organization's own as options, each under its key
  @MessagePattern({ cmd: 'select.uomMeasures' })
  uomMeasures(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.uomMeasures');
    return this.uomMeasuresService.findForSelect(query);
  }

  // Returns paginated PERSON party options for the people select component
  @MessagePattern({ cmd: 'select.people' })
  people(
    @SelectModePayload(PERSON_SELECT_MODES) query: SelectModeQueryOf<typeof PERSON_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.people — ${query.mode}`);
    return this.partiesService.findPeopleForSelect(query);
  }

  // Returns paginated COMPANY party options for the companies select component
  @MessagePattern({ cmd: 'select.companies' })
  companies(
    @SelectModePayload(COMPANY_SELECT_MODES) query: SelectModeQueryOf<typeof COMPANY_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.companies — ${query.mode}`);
    return this.partiesService.findForCompanySelect(query);
  }

  // Returns paginated tax registration options of a party for the select component
  @MessagePattern({ cmd: 'select.partyTaxRegistrations' })
  async partyTaxRegistrations(@Payload() data: PartySelectQueryDto): Promise<SelectQueryResult> {
    const { partyId, ...query } = data;
    this.logger.log(`select.partyTaxRegistrations — partyId: ${partyId}`);
    return this.partiesService.findRegistrationsForSelect(query, partyId);
  }

  // Returns paginated bank account options of a party for the select component
  @MessagePattern({ cmd: 'select.partyBankAccounts' })
  async partyBankAccounts(@Payload() data: PartySelectQueryDto): Promise<SelectQueryResult> {
    const { partyId, ...query } = data;
    this.logger.log(`select.partyBankAccounts — partyId: ${partyId}`);
    return this.partyBankAccountsService.findForSelect(query, partyId);
  }

  // Returns paginated active email or phone options of a party; in ordering mode those of a supplier company and its
  // chosen contact person, grouped by owner
  @MessagePattern({ cmd: 'select.partyCommunications' })
  partyCommunications(
    @SelectModePayload(PARTY_COMMUNICATION_SELECT_MODES) query: SelectModeQueryOf<
      typeof PARTY_COMMUNICATION_SELECT_MODES
    >,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.partyCommunications — ${query.mode}, partyId: ${query.partyId}, channel: ${query.channel}`);
    return this.partyCommunicationsService.findForSelect(query);
  }

  // Returns paginated active address options of a party, each on one line
  @MessagePattern({ cmd: 'select.partyAddresses' })
  partyAddresses(@Payload() data: PartySelectQueryDto): Promise<SelectQueryResult> {
    const { partyId, ...query } = data;
    this.logger.log(`select.partyAddresses — partyId: ${partyId}`);
    return this.partyAddressesService.findForSelect(query, partyId);
  }

  // Returns paginated location options for the select component
  @MessagePattern({ cmd: 'select.locations' })
  async locations(@Payload() data: LocationsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(
      `select.locations${data.locationRoles ? ` — locationRoles: ${data.locationRoles}` : ''}${
        data.inventoryItemId ? ` — inventoryItemId: ${data.inventoryItemId}` : ''
      }${data.groupIdKey ? ` — groupIdKey: ${data.groupIdKey}` : ''}${data.atSiteId ? ` — atSiteId: ${data.atSiteId}` : ''}`,
    );
    return this.locationsService.findForSelect(data);
  }

  // Returns paginated inventory item lot options for the select component
  @MessagePattern({ cmd: 'select.inventoryItemLots' })
  async inventoryItemLots(@Payload() data: InventoryItemLotsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.inventoryItemLots — inventoryItemId: ${data.inventoryItemId ?? 'all'}`);
    return this.inventoryItemLotsService.findForSelect(data);
  }

  // Returns an inventory item's MRP options, or those one offering variant could be listed at through its bill of
  // materials
  @MessagePattern({ cmd: 'select.inventoryItemMrps' })
  inventoryItemMrps(
    @SelectModePayload(INVENTORY_ITEM_MRP_SELECT_MODES) query: SelectModeQueryOf<
      typeof INVENTORY_ITEM_MRP_SELECT_MODES
    >,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.inventoryItemMrps — ${query.mode}`);
    return this.inventoryItemMrpsService.findForSelect(query);
  }

  // Returns paginated inventory item quant options for the select component
  @MessagePattern({ cmd: 'select.inventoryItemQuants' })
  inventoryItemQuants(
    @SelectModePayload(QUANT_SELECT_MODES) query: SelectModeQueryOf<typeof QUANT_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.inventoryItemQuants — ${query.mode}`);
    return this.inventoryItemQuantsService.findForSelect(query);
  }

  // Returns paginated inventory item serial options for the select component
  @MessagePattern({ cmd: 'select.inventoryItemSerials' })
  async inventoryItemSerials(@Payload() data: InventoryItemSerialsSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.inventoryItemSerials — quantId: ${data.quantId ?? 'all'}`);
    return this.inventoryItemSerialsService.findForSelect(data);
  }

  // Returns paginated POS terminal options for the select component
  @MessagePattern({ cmd: 'select.posTerminals' })
  async posTerminals(@Payload() data: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.posTerminals');
    return this.posTerminalsService.findForSelect(data);
  }

  // Returns paginated purchase order item options for the select component
  @MessagePattern({ cmd: 'select.purchaseOrderItems' })
  async purchaseOrderItems(@Payload() data: PurchaseOrderItemsSelectQueryDto): Promise<SelectQueryResult> {
    const { purchaseOrderId, ...query } = data;
    this.logger.log(`select.purchaseOrderItems — poId: ${purchaseOrderId}`);
    return this.purchaseOrderItemsService.findForSelectByPurchaseOrder(purchaseOrderId, query);
  }

  // Returns the ANNOUNCED inbound deliveries a goods receipt can be created from
  @MessagePattern({ cmd: 'select.receivableInboundDeliveries' })
  receivableInboundDeliveries(@Payload() data: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.receivableInboundDeliveries');
    return this.inboundDeliveriesService.findForSelectReceivable(data);
  }

  // Returns the inbound deliveries of a site an import consignment can carry
  @MessagePattern({ cmd: 'select.importableInboundDeliveries' })
  importableInboundDeliveries(@Payload() data: ImportableDeliveriesSelectQueryDto): Promise<SelectQueryResult> {
    const { siteId, ...query } = data;
    this.logger.log(`select.importableInboundDeliveries — site: ${siteId}`);
    return this.inboundDeliveriesService.findForSelectImportable(siteId, query);
  }

  // Returns import charge options, those of one country when given
  @MessagePattern({ cmd: 'select.importCharges' })
  importCharges(@Payload() data: ImportChargesSelectQueryDto): Promise<SelectQueryResult> {
    const { countryCode, excludeId, ...query } = data;
    this.logger.log('select.importCharges');
    return this.importChargesService.findForSelect(query, { countryCode, excludeId });
  }

  // Returns the open purchase order lines of an inbound delivery's supplier at its site that can still go on it
  @MessagePattern({ cmd: 'select.deliverablePurchaseOrderItems' })
  deliverablePurchaseOrderItems(
    @Payload() data: DeliverablePurchaseOrderItemsSelectQueryDto,
  ): Promise<SelectQueryResult> {
    const { inboundDeliveryId, ...query } = data;
    this.logger.log(`select.deliverablePurchaseOrderItems — inboundDeliveryId: ${inboundDeliveryId}`);
    return this.inboundDeliveryLinesService.findForSelectDeliverable(inboundDeliveryId, query);
  }

  // Returns paginated purchase order options for the select component
  @MessagePattern({ cmd: 'select.purchaseOrders' })
  purchaseOrders(@Payload() data: PurchaseOrdersSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.purchaseOrders');
    return this.purchaseOrdersService.findForSelect(data);
  }

  // Returns paginated purchase options of the workspace's sites for the select component
  @MessagePattern({ cmd: 'select.purchases' })
  purchases(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.purchases');
    return this.purchasesService.findForSelect(query);
  }

  // Returns paginated purchasing group options for the select component, only the active ones unless includeInactive
  @MessagePattern({ cmd: 'select.purchasingGroups' })
  purchasingGroups(@Payload() data: PurchasingGroupsSelectQueryDto): Promise<SelectQueryResult> {
    const { includeInactive, ...query } = data;
    this.logger.log(`select.purchasingGroups — includeInactive: ${includeInactive ?? false}`);
    return this.purchasingGroupsService.findForSelect(query, { includeInactive });
  }

  // Returns paginated supplier item options in the request's mode: priced with the price in force, plain only one
  // supplier's items and units, quotation those a quotation can take another line for
  @MessagePattern({ cmd: 'select.supplierItems' })
  supplierItems(
    @SelectModePayload(SUPPLIER_ITEM_SELECT_MODES) query: SelectModeQueryOf<typeof SUPPLIER_ITEM_SELECT_MODES>,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.supplierItems — ${query.mode}`);
    return this.purchasingPickersService.findSupplierItems(query);
  }

  // Returns paginated supplier options for the select component in the request's mode, one for each job a picker does
  @MessagePattern({ cmd: 'select.suppliers' })
  suppliers(
    @SelectModePayload(SUPPLIER_SELECT_MODES) query: SelectModeQueryOf<typeof SUPPLIER_SELECT_MODES>,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SelectQueryResult> {
    this.logger.log(`select.suppliers — ${query.mode}`);
    return this.purchasingPickersService.findSuppliers(query, sites, headers);
  }

  // Returns paginated tax class options for the select component
  @MessagePattern({ cmd: 'select.paymentTerms' })
  async paymentTerms(@Payload() data: PaymentTermsSelectQueryDto): Promise<SelectQueryResult> {
    const { allowUnpublished, ...query } = data;
    this.logger.log('select.paymentTerms');
    return this.paymentTermsService.findForSelect(query, { allowUnpublished });
  }

  // Returns paginated active property options for the select component
  @MessagePattern({ cmd: 'select.properties' })
  async properties(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.properties');
    return this.propertiesService.findForSelect(query);
  }

  // Returns the values of one property as options for the select component
  @MessagePattern({ cmd: 'select.propertyValues' })
  async propertyValues(@Payload() query: PropertyValuesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.propertyValues — propertyId: ${query.propertyId}`);
    const { propertyId, ...page } = query;
    return this.propertiesService.findValuesForSelect(propertyId, page);
  }

  // Returns the numbers one property offers as options for the select component
  @MessagePattern({ cmd: 'select.propertyAllowedNumbers' })
  async propertyAllowedNumbers(@Payload() query: PropertyValuesSelectQueryDto): Promise<SelectQueryResult> {
    this.logger.log(`select.propertyAllowedNumbers — propertyId: ${query.propertyId}`);
    const { propertyId, ...page } = query;
    return this.propertiesService.findAllowedNumbersForSelect(propertyId, page);
  }

  // Returns paginated active storage type options for the select component
  @MessagePattern({ cmd: 'select.storageTypes' })
  async storageTypes(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.storageTypes');
    return this.storageTypesService.findForSelect(query);
  }

  // Returns what one currency is worth in another on a day for a kind of document, by the organization's exchange
  // rates; no ratio when it keeps none for them
  @MessagePattern({ cmd: 'select.exchangeRatio' })
  async exchangeRatio(@Payload() query: ExchangeRatioQueryDto): Promise<{ ratio: ExchangeRatio | null }> {
    this.logger.log(`select.exchangeRatio — ${query.fromCurrencyCode}/${query.toCurrencyCode} on ${query.onDate}`);
    const ratio = await this.exchangeRatesService.findRatio(
      query.usage,
      query.fromCurrencyCode,
      query.toCurrencyCode,
      query.onDate,
    );
    return { ratio };
  }

  // Returns exchange rate type options for the select component
  @MessagePattern({ cmd: 'select.exchangeRateTypes' })
  async exchangeRateTypes(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.exchangeRateTypes');
    return this.exchangeRatesService.findTypesForSelect(query);
  }

  // Returns paginated active packaging type options for the select component
  @MessagePattern({ cmd: 'select.packagingTypes' })
  async packagingTypes(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.packagingTypes');
    return this.packagingTypesService.findForSelect(query);
  }

  @MessagePattern({ cmd: 'select.priceExclusionGroups' })
  async priceExclusionGroups(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceExclusionGroups');
    return this.priceExclusionGroupsService.findForSelect(query);
  }

  @MessagePattern({ cmd: 'select.priceLists' })
  async priceLists(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceLists');
    return this.priceListsService.findForSelect(query);
  }

  @MessagePattern({ cmd: 'select.priceSearchSequences' })
  async priceSearchSequences(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceSearchSequences');
    return this.priceSearchSequencesService.findForSelect(query);
  }

  @MessagePattern({ cmd: 'select.priceElements' })
  async priceElements(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.priceElements');
    return this.priceElementsService.findForSelect(query);
  }

  @MessagePattern({ cmd: 'select.pricingSchemes' })
  async pricingSchemes(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.pricingSchemes');
    return this.pricingSchemesService.findForSelect(query);
  }

  @MessagePattern({ cmd: 'select.taxClasses' })
  async taxClasses(@Payload() query: SelectOptionsQueryDto): Promise<SelectQueryResult> {
    this.logger.log('select.taxClasses');
    return this.taxClassesService.findForSelect(query);
  }

  // Returns paginated tax component options for the select component, optionally of one country
  @MessagePattern({ cmd: 'select.taxComponents' })
  async taxComponents(@Payload() data: TaxComponentsSelectQueryDto): Promise<SelectQueryResult> {
    const { country, ...query } = data;
    this.logger.log(`select.taxComponents — country: ${country ?? 'all'}`);
    return this.taxComponentsService.findForSelect(query, { country });
  }

  // Returns paginated tax group options for the select component, optionally of one country
  @MessagePattern({ cmd: 'select.taxGroups' })
  async taxGroups(@Payload() data: TaxGroupsSelectQueryDto): Promise<SelectQueryResult> {
    const { country, ...query } = data;
    this.logger.log(`select.taxGroups — country: ${country ?? 'all'}`);
    return this.taxGroupsService.findForSelect(query, { country });
  }

  // Returns paginated tax jurisdiction options for the select component, optionally of one country
  @MessagePattern({ cmd: 'select.taxJurisdictions' })
  async taxJurisdictions(@Payload() data: TaxJurisdictionsSelectQueryDto): Promise<SelectQueryResult> {
    const { country, ...query } = data;
    this.logger.log(`select.taxJurisdictions — country: ${country ?? 'all'}`);
    return this.taxJurisdictionsService.findForSelect(query, { country });
  }
}
