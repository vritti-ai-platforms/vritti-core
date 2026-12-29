import { CategoriesDomainModule } from '@domain/categories/categories.module';
import { ExchangeRatesDomainModule } from '@domain/exchange-rates/exchange-rates.module';
import { ImportRulesDomainModule } from '@domain/import-rules/import-rules.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemLotsDomainModule } from '@domain/inventory-item-lots/inventory-item-lots.module';
import { InventoryItemMrpsDomainModule } from '@domain/inventory-item-mrps/inventory-item-mrps.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemSerialsDomainModule } from '@domain/inventory-item-serials/inventory-item-serials.module';
import { InventoryItemsDomainModule } from '@domain/inventory-items/inventory-items.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { OfferingVariantsDomainModule } from '@domain/offering-variants/offering-variants.module';
import { OfferingsDomainModule } from '@domain/offerings/offerings.module';
import { PackagingTypesDomainModule } from '@domain/packaging-types/packaging-types.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PartyAddressesDomainModule } from '@domain/party-addresses/party-addresses.module';
import { PartyBankAccountsDomainModule } from '@domain/party-bank-accounts/party-bank-accounts.module';
import { PartyCommunicationsDomainModule } from '@domain/party-communications/party-communications.module';
import { PartyRelationshipsDomainModule } from '@domain/party-relationships/party-relationships.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { PosTerminalsDomainModule } from '@domain/pos-terminals/pos-terminals.module';
import { PriceElementsDomainModule } from '@domain/price-elements/price-elements.module';
import { PriceExclusionGroupsDomainModule } from '@domain/price-exclusion-groups/price-exclusion-groups.module';
import { PriceListsDomainModule } from '@domain/price-lists/price-lists.module';
import { PriceSearchSequencesDomainModule } from '@domain/price-search-sequences/price-search-sequences.module';
import { PricingSchemesDomainModule } from '@domain/pricing-schemes/pricing-schemes.module';
import { PropertiesDomainModule } from '@domain/properties/properties.module';
import { PurchaseItemsDomainModule } from '@domain/purchase-items/purchase-items.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { PurchasingGroupsDomainModule } from '@domain/purchasing-groups/purchasing-groups.module';
import { StorageTypesDomainModule } from '@domain/storage-types/storage-types.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierQuotationsDomainModule } from '@domain/supplier-quotations/supplier-quotations.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { TaxClassesDomainModule } from '@domain/tax-classes/tax-classes.module';
import { TaxComponentsDomainModule } from '@domain/tax-components/tax-components.module';
import { TaxGroupsDomainModule } from '@domain/tax-groups/tax-groups.module';
import { TaxJurisdictionsDomainModule } from '@domain/tax-jurisdictions/tax-jurisdictions.module';
import { UomDomainModule } from '@domain/uom/uom.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { SiteInternalSupplyModule } from '@/modules/site/internal-supply/internal-supply.module';
import { SitePurchaseOrderingModule } from '@/modules/site/purchase-ordering/purchase-ordering.module';
import { SitePurchasingRulesModule } from '@/modules/site/purchasing-rules/purchasing-rules.module';
import { SelectController } from './select.controller';
import { InventoryItemUnitsService } from './services/inventory-item-units.service';
import { PurchasingPickersService } from './services/purchasing-pickers.service';
import { UnitPickersService } from './services/unit-pickers.service';

@Module({
  imports: [
    SitePurchasingRulesModule,
    SitePurchaseOrderingModule,
    SiteInternalSupplyModule,
    CategoriesDomainModule,
    InventoryItemsDomainModule,
    OfferingsDomainModule,
    OfferingVariantsDomainModule,
    UomDomainModule,
    UomConversionsDomainModule,
    PartiesDomainModule,
    LocationsDomainModule,
    PartyAddressesDomainModule,
    PartyBankAccountsDomainModule,
    PartyCommunicationsDomainModule,
    PartyRelationshipsDomainModule,
    InventoryItemLotsDomainModule,
    InventoryItemMrpsDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemSerialsDomainModule,
    PosTerminalsDomainModule,
    PurchaseOrderItemsDomainModule,
    InboundDeliveriesDomainModule,
    PurchaseOrdersDomainModule,
    PurchasesDomainModule,
    PurchasingGroupsDomainModule,
    SupplierItemsDomainModule,
    PurchaseItemsDomainModule,
    SupplierQuotationsDomainModule,
    SuppliersDomainModule,
    PaymentTermsDomainModule,
    PropertiesDomainModule,
    StorageTypesDomainModule,
    ExchangeRatesDomainModule,
    ImportRulesDomainModule,
    PackagingTypesDomainModule,
    PriceExclusionGroupsDomainModule,
    PriceListsDomainModule,
    PriceSearchSequencesDomainModule,
    PriceElementsDomainModule,
    PricingSchemesDomainModule,
    TaxClassesDomainModule,
    TaxComponentsDomainModule,
    TaxGroupsDomainModule,
    TaxJurisdictionsDomainModule,
  ],
  controllers: [SelectController],
  providers: [PurchasingPickersService, InventoryItemUnitsService, UnitPickersService],
})
export class SelectModule {}
