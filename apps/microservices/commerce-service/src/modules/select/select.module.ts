import { AttributeTemplatesDomainModule } from '@domain/attribute-templates/attribute-templates.module';
import { CategoriesDomainModule } from '@domain/categories/categories.module';
import { CostCategoriesDomainModule } from '@domain/cost-categories/cost-categories.module';
import { CustomersDomainModule } from '@domain/customers/customers.module';
import { DimensionTemplatesDomainModule } from '@domain/dimension-templates/dimension-templates.module';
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
import { PriceListsDomainModule } from '@domain/price-lists/price-lists.module';
import { PriceSearchSequencesDomainModule } from '@domain/price-search-sequences/price-search-sequences.module';
import { PricingSchemesDomainModule } from '@domain/pricing-schemes/pricing-schemes.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { PurchasingGroupsDomainModule } from '@domain/purchasing-groups/purchasing-groups.module';
import { StorageTypesDomainModule } from '@domain/storage-types/storage-types.module';
import { SupplierItemsDomainModule } from '@domain/supplier-items/supplier-items.module';
import { SupplierTermsDomainModule } from '@domain/supplier-terms/supplier-terms.module';
import { SuppliersDomainModule } from '@domain/suppliers/suppliers.module';
import { TaxClassesDomainModule } from '@domain/tax-classes/tax-classes.module';
import { TaxComponentsDomainModule } from '@domain/tax-components/tax-components.module';
import { TaxGroupsDomainModule } from '@domain/tax-groups/tax-groups.module';
import { TaxJurisdictionsDomainModule } from '@domain/tax-jurisdictions/tax-jurisdictions.module';
import { UomDomainModule } from '@domain/uom/uom.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { UomDimensionsDomainModule } from '@domain/uom-dimensions/uom-dimensions.module';
import { Module } from '@nestjs/common';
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
    CategoriesDomainModule,
    InventoryItemsDomainModule,
    AttributeTemplatesDomainModule,
    DimensionTemplatesDomainModule,
    OfferingsDomainModule,
    OfferingVariantsDomainModule,
    UomDomainModule,
    UomDimensionsDomainModule,
    UomConversionsDomainModule,
    PartiesDomainModule,
    CustomersDomainModule,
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
    CostCategoriesDomainModule,
    SupplierTermsDomainModule,
    SupplierItemsDomainModule,
    SuppliersDomainModule,
    PaymentTermsDomainModule,
    StorageTypesDomainModule,
    PackagingTypesDomainModule,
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
