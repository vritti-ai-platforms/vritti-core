import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from './commerce-gateway-services.module';
import { LeAttributeTemplatesGatewayController } from './le-api/attribute-templates/attribute-templates-gateway.controller';
import { LeCustomerBillingGatewayController } from './le-api/customer-billing/le-customer-billing-gateway.controller';
import { LeDimensionTemplatesGatewayController } from './le-api/dimension-templates/dimension-templates-gateway.controller';
import { LeEntityDetailsGatewayController } from './le-api/entity-details/entity-details-gateway.controller';
import { LeGoodsReceiptsGatewayController } from './le-api/goods-receipts/goods-receipts-gateway.controller';
import { LeInboundDeliveriesGatewayController } from './le-api/inbound-deliveries/inbound-deliveries-gateway.controller';
import { LeInventoryItemPricesGatewayController } from './le-api/inventory-items/inventory-item-prices-gateway.controller';
import { LeInventoryItemsGatewayController } from './le-api/inventory-items/inventory-items-gateway.controller';
import { LePurchaseOrdersGatewayController } from './le-api/purchase-orders/purchase-orders-gateway.controller';
import { SupplierBillingGatewayController } from './le-api/supplier-billing/supplier-billing-gateway.controller';
import { SuppliersGatewayController } from './le-api/suppliers/suppliers-gateway.controller';
import { OrgAttributeTemplatesGatewayController } from './org-api/attribute-templates/attribute-templates-gateway.controller';
import { CategoriesGatewayController } from './org-api/categories/categories-gateway.controller';
import { CompaniesGatewayController } from './org-api/companies/companies-gateway.controller';
import { CostCategoriesGatewayController } from './org-api/cost-categories/cost-categories-gateway.controller';
import { CostCategoriesResolver } from './org-api/cost-categories/cost-categories-gateway.resolver';
import { OrgCustomerBillingGatewayController } from './org-api/customer-billing/org-customer-billing-gateway.controller';
import { OrgDimensionTemplatesGatewayController } from './org-api/dimension-templates/dimension-templates-gateway.controller';
import { InventoryItemsGatewayController as OrgInventoryItemsGatewayController } from './org-api/inventory-items/inventory-items-gateway.controller';
import { OrgOfferingsGatewayController } from './org-api/offerings/offerings-gateway.controller';
import { PackagingTypesGatewayController } from './org-api/packaging-types/packaging-types-gateway.controller';
import { PaymentTermsGatewayController } from './org-api/payment-terms/payment-terms-gateway.controller';
import { PeopleAppController } from './org-api/people/people.app.controller';
import { PeopleGatewayController } from './org-api/people/people-gateway.controller';
import { PricingGatewayController } from './org-api/pricing/pricing-gateway.controller';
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
import { PoSupplierItemsGatewayController } from './po-api/suppliers/items/po-supplier-items-gateway.controller';
import { PoSuppliersGatewayController } from './po-api/suppliers/po-suppliers-gateway.controller';
import { PoSupplierPricesGatewayController } from './po-api/suppliers/prices/po-supplier-prices-gateway.controller';
import { PoSupplierQuotationsGatewayController } from './po-api/suppliers/quotations/po-supplier-quotations-gateway.controller';
import { PoSupplierSourcingRulesGatewayController } from './po-api/suppliers/sourcing-rules/po-supplier-sourcing-rules-gateway.controller';
import { SelectApiController } from './select-api/select-api.controller';
import { SelectApiResolver } from './select-api/select-api.resolver';
import { SiteAttributeTemplatesGatewayController } from './site-api/attribute-templates/attribute-templates-gateway.controller';
import { CustomerBillingGatewayController } from './site-api/customer-billing/customer-billing-gateway.controller';
import { CustomersGatewayController } from './site-api/customers/customers-gateway.controller';
import { SiteDimensionTemplatesGatewayController } from './site-api/dimension-templates/dimension-templates-gateway.controller';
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

@Module({
  imports: [CommerceGatewayServicesModule],
  controllers: [
    // Organization (org-api/)
    OrgAttributeTemplatesGatewayController,
    CategoriesGatewayController,
    CompaniesGatewayController,
    CostCategoriesGatewayController,
    OrgCustomerBillingGatewayController,
    OrgDimensionTemplatesGatewayController,
    OrgInventoryItemsGatewayController,
    OrgOfferingsGatewayController,
    PackagingTypesGatewayController,
    PaymentTermsGatewayController,
    PeopleGatewayController,
    PeopleAppController,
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
    LeAttributeTemplatesGatewayController,
    LeCustomerBillingGatewayController,
    LeDimensionTemplatesGatewayController,
    LeEntityDetailsGatewayController,
    LeGoodsReceiptsGatewayController,
    LeInboundDeliveriesGatewayController,
    LeInventoryItemPricesGatewayController,
    LeInventoryItemsGatewayController,
    LePurchaseOrdersGatewayController,
    SupplierBillingGatewayController,
    SuppliersGatewayController,
    // Sales organization (so-api/)
    SoCartsGatewayController,
    SoCatalogsGatewayController,
    // Purchasing organization (po-api/)
    PoPurchaseOrdersGatewayController,
    PoPurchasesGatewayController,
    PoQuotationsGatewayController,
    PoSupplierItemsGatewayController,
    PoSuppliersGatewayController,
    PoSupplierPricesGatewayController,
    PoSupplierQuotationsGatewayController,
    PoSupplierSourcingRulesGatewayController,
    // Site (site-api/)
    SiteAttributeTemplatesGatewayController,
    CustomerBillingGatewayController,
    CustomersGatewayController,
    SiteDimensionTemplatesGatewayController,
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
    CostCategoriesResolver,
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
