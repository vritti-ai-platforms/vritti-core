import { AppDomainModule } from '@domain/app/app.module';
import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { OrganizationDomainModule } from '@domain/organization/organization.module';
import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { SalesOrganizationDomainModule } from '@domain/sales-organization/sales-organization.module';
import { SiteDomainModule } from '@domain/site/site.module';
import { UserDomainModule } from '@domain/user/user.module';
import { Module } from '@nestjs/common';
import { ScopedNatsClientService } from '@/services/scoped-nats-client.service';
import { ActivitiesGatewayService } from './domain/activities/services/activities-gateway.service';
import { UserActivityGatewayService } from './domain/activities/services/user-activity-gateway.service';
import { CustomerBillingDocumentsService } from './domain/customer-billing/services/customer-billing-documents.service';
import { CustomerBillingNamesService } from './domain/customer-billing/services/customer-billing-names.service';
import { PurchaseOrderDocumentsService } from './domain/purchase-orders/services/purchase-order-documents.service';
import { PurchaseNamesService } from './domain/purchases/services/purchase-names.service';
import { SupplierBillingDocumentsService } from './domain/supplier-billing/services/supplier-billing-documents.service';
import { LeAttributeTemplatesGatewayService } from './le-api/attribute-templates/services/attribute-templates-gateway.service';
import { LeCustomerBillingGatewayService } from './le-api/customer-billing/services/le-customer-billing-gateway.service';
import { LeDimensionTemplatesGatewayService } from './le-api/dimension-templates/services/dimension-templates-gateway.service';
import { LeEntityDetailsGatewayService } from './le-api/entity-details/services/entity-details-gateway.service';
import { LeGoodsReceiptsGatewayService } from './le-api/goods-receipts/services/goods-receipts-gateway.service';
import { LeInboundDeliveriesGatewayService } from './le-api/inbound-deliveries/services/inbound-deliveries-gateway.service';
import { LeInventoryItemPricesGatewayService } from './le-api/inventory-items/services/inventory-item-prices-gateway.service';
import { LeInventoryItemsGatewayService } from './le-api/inventory-items/services/inventory-items-gateway.service';
import { LePurchaseOrdersGatewayService } from './le-api/purchase-orders/services/purchase-orders-gateway.service';
import { SupplierBillingGatewayService } from './le-api/supplier-billing/services/supplier-billing-gateway.service';
import { SuppliersGatewayService } from './le-api/suppliers/services/suppliers-gateway.service';
import { OrgAttributeTemplatesGatewayService } from './org-api/attribute-templates/services/attribute-templates-gateway.service';
import { CategoriesGatewayService } from './org-api/categories/services/categories-gateway.service';
import { CheckoutsGatewayService } from './org-api/checkouts/services/checkouts-gateway.service';
import { CompaniesGatewayService } from './org-api/companies/services/companies-gateway.service';
import { CostCategoriesGatewayService } from './org-api/cost-categories/services/cost-categories-gateway.service';
import { OrgCustomerBillingGatewayService } from './org-api/customer-billing/services/org-customer-billing-gateway.service';
import { OrgDimensionTemplatesGatewayService } from './org-api/dimension-templates/services/dimension-templates-gateway.service';
import { InventoryItemsGatewayService as OrgInventoryItemsGatewayService } from './org-api/inventory-items/services/inventory-items-gateway.service';
import { LegalEntityPartiesGatewayService } from './org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { OrgOfferingsGatewayService } from './org-api/offerings/services/offerings-gateway.service';
import { PackagingTypesGatewayService } from './org-api/packaging-types/services/packaging-types-gateway.service';
import { PaymentTermsGatewayService } from './org-api/payment-terms/services/payment-terms-gateway.service';
import { PeopleGatewayService } from './org-api/people/services/people-gateway.service';
import { PricingGatewayService } from './org-api/pricing/services/pricing-gateway.service';
import { PurchasingGroupsGatewayService } from './org-api/purchasing-groups/services/purchasing-groups-gateway.service';
import { StorageTypesGatewayService } from './org-api/storage-types/services/storage-types-gateway.service';
import { StructureReferencesGatewayService } from './org-api/structure-references/services/structure-references-gateway.service';
import { InternalSupplierCodesGatewayService } from './org-api/suppliers/services/internal-supplier-codes-gateway.service';
import { OrgSuppliersGatewayService } from './org-api/suppliers/services/org-suppliers-gateway.service';
import { OrgSupplierSettingsGatewayService } from './org-api/suppliers/settings/services/org-supplier-settings-gateway.service';
import { TaxClassesGatewayService } from './org-api/tax-classes/services/tax-classes-gateway.service';
import { TaxComponentsGatewayService } from './org-api/tax-components/services/tax-components-gateway.service';
import { TaxGroupsGatewayService } from './org-api/tax-groups/services/tax-groups-gateway.service';
import { TaxJurisdictionsGatewayService } from './org-api/tax-jurisdictions/services/tax-jurisdictions-gateway.service';
import { TransportDocumentRulesGatewayService } from './org-api/transport-document-rules/services/transport-document-rules-gateway.service';
import { UomGatewayService } from './org-api/uom/services/uom-gateway.service';
import { PoPurchaseOrdersGatewayService } from './po-api/purchase-orders/services/po-purchase-orders-gateway.service';
import { PoPurchasesGatewayService } from './po-api/purchases/services/po-purchases-gateway.service';
import { PoQuotationsGatewayService } from './po-api/quotations/services/po-quotations-gateway.service';
import { PoSupplierItemsGatewayService } from './po-api/suppliers/items/services/po-supplier-items-gateway.service';
import { PoSupplierPricesGatewayService } from './po-api/suppliers/prices/services/po-supplier-prices-gateway.service';
import { PoSupplierQuotationsGatewayService } from './po-api/suppliers/quotations/services/po-supplier-quotations-gateway.service';
import { PoSuppliersGatewayService } from './po-api/suppliers/services/po-suppliers-gateway.service';
import { PoSupplierSourcingRulesGatewayService } from './po-api/suppliers/sourcing-rules/services/po-supplier-sourcing-rules-gateway.service';
import { SelectApiGatewayService } from './select-api/services/select-api-gateway.service';
import { SiteAttributeTemplatesGatewayService } from './site-api/attribute-templates/services/attribute-templates-gateway.service';
import { CustomerBillingGatewayService } from './site-api/customer-billing/services/customer-billing-gateway.service';
import { CustomersGatewayService } from './site-api/customers/services/customers-gateway.service';
import { SiteDimensionTemplatesGatewayService } from './site-api/dimension-templates/services/dimension-templates-gateway.service';
import { GoodsReceiptsGatewayService } from './site-api/goods-receipts/services/goods-receipts-gateway.service';
import { InboundDeliveriesGatewayService } from './site-api/inbound-deliveries/services/inbound-deliveries-gateway.service';
import { InventoryItemQuantsGatewayService } from './site-api/inventory-item-quants/services/inventory-item-quants-gateway.service';
import { SiteInventoryItemPricesGatewayService } from './site-api/inventory-items/services/inventory-item-prices-gateway.service';
import { SiteInventoryItemsGatewayService } from './site-api/inventory-items/services/inventory-items-gateway.service';
import { LocationsGatewayService } from './site-api/locations/services/locations-gateway.service';
import { OrdersGatewayService } from './site-api/orders/services/orders-gateway.service';
import { OutboundDeliveriesGatewayService } from './site-api/outbound-deliveries/services/outbound-deliveries-gateway.service';
import { OutboundDeliveryShipmentsGatewayService } from './site-api/outbound-deliveries/services/outbound-delivery-shipments-gateway.service';
import { PosTerminalsGatewayService } from './site-api/pos-terminals/services/pos-terminals-gateway.service';
import { PurchaseOrdersGatewayService } from './site-api/purchase-orders/services/purchase-orders-gateway.service';
import { PurchasesGatewayService } from './site-api/purchases/services/purchases-gateway.service';
import { StockAdjustmentsGatewayService } from './site-api/stock-adjustments/services/stock-adjustments-gateway.service';
import { SoCartsGatewayService } from './so-api/carts/services/carts-gateway.service';
import { SoCatalogsGatewayService } from './so-api/catalogs/services/catalogs-gateway.service';
import { StorefrontGatewayService } from './so-api/storefront/services/storefront-gateway.service';

const services = [
  // Organization (org-api/)
  OrgAttributeTemplatesGatewayService,
  CategoriesGatewayService,
  CheckoutsGatewayService,
  CompaniesGatewayService,
  CostCategoriesGatewayService,
  OrgCustomerBillingGatewayService,
  OrgDimensionTemplatesGatewayService,
  OrgInventoryItemsGatewayService,
  LegalEntityPartiesGatewayService,
  OrgOfferingsGatewayService,
  PackagingTypesGatewayService,
  PaymentTermsGatewayService,
  PeopleGatewayService,
  PurchasingGroupsGatewayService,
  StorageTypesGatewayService,
  StructureReferencesGatewayService,
  InternalSupplierCodesGatewayService,
  OrgSuppliersGatewayService,
  OrgSupplierSettingsGatewayService,
  PricingGatewayService,
  TaxClassesGatewayService,
  TaxComponentsGatewayService,
  TaxGroupsGatewayService,
  TaxJurisdictionsGatewayService,
  TransportDocumentRulesGatewayService,
  UomGatewayService,
  // Legal entity (le-api/)
  LeAttributeTemplatesGatewayService,
  LeCustomerBillingGatewayService,
  LeDimensionTemplatesGatewayService,
  LeEntityDetailsGatewayService,
  LeGoodsReceiptsGatewayService,
  LeInboundDeliveriesGatewayService,
  LeInventoryItemPricesGatewayService,
  LeInventoryItemsGatewayService,
  LePurchaseOrdersGatewayService,
  SupplierBillingGatewayService,
  SuppliersGatewayService,
  // Sales organization (so-api/)
  SoCartsGatewayService,
  SoCatalogsGatewayService,
  StorefrontGatewayService,
  // Purchasing organization (po-api/)
  PoPurchaseOrdersGatewayService,
  PoPurchasesGatewayService,
  PoQuotationsGatewayService,
  PoSupplierItemsGatewayService,
  PoSupplierPricesGatewayService,
  PoSupplierQuotationsGatewayService,
  PoSuppliersGatewayService,
  PoSupplierSourcingRulesGatewayService,
  // Site (site-api/)
  SiteAttributeTemplatesGatewayService,
  CustomerBillingGatewayService,
  CustomersGatewayService,
  SiteDimensionTemplatesGatewayService,
  GoodsReceiptsGatewayService,
  InboundDeliveriesGatewayService,
  InventoryItemQuantsGatewayService,
  SiteInventoryItemPricesGatewayService,
  SiteInventoryItemsGatewayService,
  LocationsGatewayService,
  OrdersGatewayService,
  OutboundDeliveriesGatewayService,
  OutboundDeliveryShipmentsGatewayService,
  PosTerminalsGatewayService,
  PurchaseOrdersGatewayService,
  PurchasesGatewayService,
  StockAdjustmentsGatewayService,
  // Pickers for every workspace (select-api/)
  SelectApiGatewayService,
  // Shared by every workspace (domain/)
  ActivitiesGatewayService,
  UserActivityGatewayService,
  CustomerBillingDocumentsService,
  CustomerBillingNamesService,
  PurchaseOrderDocumentsService,
  PurchaseNamesService,
  SupplierBillingDocumentsService,
];

// Every commerce gateway service, and nothing else
@Module({
  imports: [
    SiteDomainModule,
    LegalEntityDomainModule,
    AppDomainModule,
    UserDomainModule,
    OrganizationDomainModule,
    PurchasingOrganizationDomainModule,
    SalesOrganizationDomainModule,
  ],
  providers: [...services, ScopedNatsClientService],
  exports: services,
})
export class CommerceGatewayServicesModule {}
