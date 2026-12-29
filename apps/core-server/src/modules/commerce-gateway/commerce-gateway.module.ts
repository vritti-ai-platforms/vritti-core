import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from './commerce-gateway-services.module';
import { LeCustomerBillingGatewayController } from './le-api/customer-billing/le-customer-billing-gateway.controller';
import { LeEntityDetailsGatewayController } from './le-api/entity-details/entity-details-gateway.controller';
import { LeGoodsReceiptsGatewayController } from './le-api/goods-receipts/goods-receipts-gateway.controller';
import { ImportConsignmentsGatewayController } from './le-api/import-consignments/import-consignments-gateway.controller';
import { LeInboundDeliveriesGatewayController } from './le-api/inbound-deliveries/inbound-deliveries-gateway.controller';
import { LeInventoryItemPricesGatewayController } from './le-api/inventory-items/inventory-item-prices-gateway.controller';
import { LeInventoryItemsGatewayController } from './le-api/inventory-items/inventory-items-gateway.controller';
import { LePurchaseOrdersGatewayController } from './le-api/purchase-orders/purchase-orders-gateway.controller';
import { LeStockValuationGatewayController } from './le-api/stock-valuation/stock-valuation-gateway.controller';
import { SupplierBillingGatewayController } from './le-api/supplier-billing/supplier-billing-gateway.controller';
import { SuppliersGatewayController } from './le-api/suppliers/suppliers-gateway.controller';
import { CategoriesGatewayController } from './org-api/categories/categories-gateway.controller';
import { CompaniesGatewayController } from './org-api/companies/companies-gateway.controller';
import { OrgCustomerBillingGatewayController } from './org-api/customer-billing/org-customer-billing-gateway.controller';
import { ExchangeRatesGatewayController } from './org-api/exchange-rates/exchange-rates-gateway.controller';
import { ImportRulesGatewayController } from './org-api/import-rules/import-rules-gateway.controller';
import { InventoryItemsGatewayController as OrgInventoryItemsGatewayController } from './org-api/inventory-items/inventory-items-gateway.controller';
import { OrgOfferingsGatewayController } from './org-api/offerings/offerings-gateway.controller';
import { PackagingTypesGatewayController } from './org-api/packaging-types/packaging-types-gateway.controller';
import { PaymentTermsGatewayController } from './org-api/payment-terms/payment-terms-gateway.controller';
import { PeopleAppController } from './org-api/people/people.app.controller';
import { PeopleGatewayController } from './org-api/people/people-gateway.controller';
import { PricingGatewayController } from './org-api/pricing/pricing-gateway.controller';
import { PropertiesGatewayController } from './org-api/properties/properties-gateway.controller';
import { PurchasingGroupsGatewayController } from './org-api/purchasing-groups/purchasing-groups-gateway.controller';
import { StorageTypesGatewayController } from './org-api/storage-types/storage-types-gateway.controller';
import { OrgSuppliersGatewayController } from './org-api/suppliers/org-suppliers-gateway.controller';
import { OrgSupplierSettingsGatewayController } from './org-api/suppliers/settings/org-supplier-settings-gateway.controller';
import { TaxClassesGatewayController } from './org-api/tax-classes/tax-classes-gateway.controller';
import { TaxComponentsGatewayController } from './org-api/tax-components/tax-components-gateway.controller';
import { TaxGroupsGatewayController } from './org-api/tax-groups/tax-groups-gateway.controller';
import { TaxJurisdictionsGatewayController } from './org-api/tax-jurisdictions/tax-jurisdictions-gateway.controller';
import { TransportDocumentRulesGatewayController } from './org-api/transport-document-rules/transport-document-rules-gateway.controller';
import { UomGatewayController } from './org-api/uom/uom-gateway.controller';
import { UomResolver } from './org-api/uom/uom-gateway.resolver';
import { PoPurchaseOrdersGatewayController } from './po-api/purchase-orders/po-purchase-orders-gateway.controller';
import { PoPurchasesGatewayController } from './po-api/purchases/po-purchases-gateway.controller';
import { PoQuotationsGatewayController } from './po-api/quotations/po-quotations-gateway.controller';
import { PoSupplierDeliveryCostsGatewayController } from './po-api/suppliers/delivery-costs/po-supplier-delivery-costs-gateway.controller';
import { PoSupplierItemsGatewayController } from './po-api/suppliers/items/po-supplier-items-gateway.controller';
import { PoSuppliersGatewayController } from './po-api/suppliers/po-suppliers-gateway.controller';
import { PoSupplierPricesGatewayController } from './po-api/suppliers/prices/po-supplier-prices-gateway.controller';
import { PoSupplierQuotationsGatewayController } from './po-api/suppliers/quotations/po-supplier-quotations-gateway.controller';
import { PoSupplierSourcingRulesGatewayController } from './po-api/suppliers/sourcing-rules/po-supplier-sourcing-rules-gateway.controller';
import { SelectApiController } from './select-api/select-api.controller';
import { SelectApiResolver } from './select-api/select-api.resolver';
import { CustomerBillingGatewayController } from './site-api/customer-billing/customer-billing-gateway.controller';
import { GoodsReceiptsGatewayController } from './site-api/goods-receipts/goods-receipts-gateway.controller';
import { GoodsReceiptsResolver } from './site-api/goods-receipts/goods-receipts-gateway.resolver';
import { InboundDeliveriesGatewayController } from './site-api/inbound-deliveries/inbound-deliveries-gateway.controller';
import { InventoryItemQuantsGatewayController } from './site-api/inventory-item-quants/inventory-item-quants-gateway.controller';
import { InventoryItemLedgerResolver } from './site-api/inventory-items/inventory-item-ledger-gateway.resolver';
import { InventoryItemLocationsResolver } from './site-api/inventory-items/inventory-item-locations-gateway.resolver';
import { SiteInventoryItemPricesGatewayController } from './site-api/inventory-items/inventory-item-prices-gateway.controller';
import { InventoryItemQuantsFeedResolver } from './site-api/inventory-items/inventory-item-quants-gateway.resolver';
import { InventoryItemStockLevelsResolver } from './site-api/inventory-items/inventory-item-stock-levels-gateway.resolver';
import { InventoryItemSuppliersResolver } from './site-api/inventory-items/inventory-item-suppliers-gateway.resolver';
import { InventoryItemUomConversionsResolver } from './site-api/inventory-items/inventory-item-uom-conversions-gateway.resolver';
import { SiteInventoryItemsGatewayController } from './site-api/inventory-items/inventory-items-gateway.controller';
import { InventoryItemsResolver } from './site-api/inventory-items/inventory-items-gateway.resolver';
import { LocationsGatewayController } from './site-api/locations/locations-gateway.controller';
import { OrdersGatewayController } from './site-api/orders/orders-gateway.controller';
import { OutboundDeliveriesGatewayController } from './site-api/outbound-deliveries/outbound-deliveries-gateway.controller';
import { PosTerminalsGatewayController } from './site-api/pos-terminals/pos-terminals-gateway.controller';
import { PurchaseOrdersGatewayController } from './site-api/purchase-orders/purchase-orders-gateway.controller';
import { PurchasesGatewayController } from './site-api/purchases/purchases-gateway.controller';
import { StockAdjustmentsGatewayController } from './site-api/stock-adjustments/stock-adjustments-gateway.controller';
import { SoCartsGatewayController } from './so-api/carts/carts-gateway.controller';
import { SoCatalogsGatewayController } from './so-api/catalogs/catalogs-gateway.controller';
import { SoCustomersGatewayController } from './so-api/customers/customers-gateway.controller';

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [
    // Organization (org-api/)
    CategoriesGatewayController,
    CompaniesGatewayController,
    OrgCustomerBillingGatewayController,
    OrgInventoryItemsGatewayController,
    OrgOfferingsGatewayController,
    ExchangeRatesGatewayController,
    ImportRulesGatewayController,
    PackagingTypesGatewayController,
    PaymentTermsGatewayController,
    PeopleGatewayController,
    PeopleAppController,
    PropertiesGatewayController,
    PurchasingGroupsGatewayController,
    StorageTypesGatewayController,
    OrgSuppliersGatewayController,
    OrgSupplierSettingsGatewayController,
    PricingGatewayController,
    TaxClassesGatewayController,
    TaxComponentsGatewayController,
    TaxGroupsGatewayController,
    TaxJurisdictionsGatewayController,
    TransportDocumentRulesGatewayController,
    UomGatewayController,
    // Legal entity (le-api/)
    LeCustomerBillingGatewayController,
    LeEntityDetailsGatewayController,
    LeGoodsReceiptsGatewayController,
    ImportConsignmentsGatewayController,
    LeInboundDeliveriesGatewayController,
    LeInventoryItemPricesGatewayController,
    LeInventoryItemsGatewayController,
    LePurchaseOrdersGatewayController,
    LeStockValuationGatewayController,
    SupplierBillingGatewayController,
    SuppliersGatewayController,
    // Sales organization (so-api/)
    SoCartsGatewayController,
    SoCatalogsGatewayController,
    SoCustomersGatewayController,
    // Purchasing organization (po-api/)
    PoPurchaseOrdersGatewayController,
    PoPurchasesGatewayController,
    PoQuotationsGatewayController,
    PoSupplierItemsGatewayController,
    PoSuppliersGatewayController,
    PoSupplierPricesGatewayController,
    PoSupplierDeliveryCostsGatewayController,
    PoSupplierQuotationsGatewayController,
    PoSupplierSourcingRulesGatewayController,
    // Site (site-api/)
    CustomerBillingGatewayController,
    GoodsReceiptsGatewayController,
    InboundDeliveriesGatewayController,
    InventoryItemQuantsGatewayController,
    SiteInventoryItemPricesGatewayController,
    SiteInventoryItemsGatewayController,
    LocationsGatewayController,
    OrdersGatewayController,
    OutboundDeliveriesGatewayController,
    PosTerminalsGatewayController,
    PurchaseOrdersGatewayController,
    PurchasesGatewayController,
    StockAdjustmentsGatewayController,
    // Pickers for every workspace (select-api/)
    SelectApiController,
  ],
  // Mobile GraphQL resolvers (MOBILE-only @Require(AuthType.Session); thin forwards to the gateway services), by scope
  providers: [
    // Organization (org-api/)
    UomResolver,
    // Site (site-api/)
    GoodsReceiptsResolver,
    InventoryItemLedgerResolver,
    InventoryItemLocationsResolver,
    InventoryItemQuantsFeedResolver,
    InventoryItemStockLevelsResolver,
    InventoryItemSuppliersResolver,
    InventoryItemUomConversionsResolver,
    InventoryItemsResolver,
    // Pickers for every workspace (select-api/)
    SelectApiResolver,
  ],
})
export class CommerceGatewayModule {}
