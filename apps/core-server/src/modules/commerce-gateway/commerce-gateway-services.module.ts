import { AppDomainModule } from '@domain/app/app.module';
import { LegalEntityDomainModule } from '@domain/legal-entity/legal-entity.module';
import { LogisticsProviderAccountDomainModule } from '@domain/logistics-provider-account/logistics-provider-account.module';
import { OrganizationDomainModule } from '@domain/organization/organization.module';
import { PaymentGatewayConfigDomainModule } from '@domain/payment-gateway-config/payment-gateway-config.module';
import { PayoutChannelDomainModule } from '@domain/payout-channel/payout-channel.module';
import { PurchasingOrganizationDomainModule } from '@domain/purchasing-organization/purchasing-organization.module';
import { SiteDomainModule } from '@domain/site/site.module';
import { UserDomainModule } from '@domain/user/user.module';
import { Module } from '@nestjs/common';
import { LogisticsGatewayServicesModule } from '@/modules/logistics-gateway/logistics-gateway-services.module';
import { ScopedNatsClientService } from '@/services/scoped-nats-client.service';
import { PurchaseOrderDocumentsService } from './domain/purchase-orders/services/purchase-order-documents.service';
import { PurchaseNamesService } from './domain/purchases/services/purchase-names.service';
import { SalesInvoiceDocumentsService } from './domain/sales-invoices/services/sales-invoice-documents.service';
import { SalesInvoiceNamesService } from './domain/sales-invoices/services/sales-invoice-names.service';
import { StockTransferDeliveryNoteService } from './domain/stock-transfers/services/stock-transfer-delivery-note.service';
import { StockTransferNamesService } from './domain/stock-transfers/services/stock-transfer-names.service';
import { SupplierBillingDocumentsService } from './domain/supplier-billing/services/supplier-billing-documents.service';
import { LeAttributeTemplatesGatewayService } from './le-api/attribute-templates/services/attribute-templates-gateway.service';
import { LeCartsGatewayService } from './le-api/carts/services/carts-gateway.service';
import { LeCatalogChannelsGatewayService } from './le-api/catalog-channels/services/catalog-channels-gateway.service';
import { LeCatalogsGatewayService } from './le-api/catalogs/services/catalogs-gateway.service';
import { LeDimensionTemplatesGatewayService } from './le-api/dimension-templates/services/dimension-templates-gateway.service';
import { LeEntityDetailsGatewayService } from './le-api/entity-details/services/entity-details-gateway.service';
import { LeGoodsReceiptsGatewayService } from './le-api/goods-receipts/services/goods-receipts-gateway.service';
import { LeInboundDeliveriesGatewayService } from './le-api/inbound-deliveries/services/inbound-deliveries-gateway.service';
import { LeInventoryItemPricesGatewayService } from './le-api/inventory-items/services/inventory-item-prices-gateway.service';
import { LeInventoryItemsGatewayService } from './le-api/inventory-items/services/inventory-items-gateway.service';
import { LeOfferingsGatewayService } from './le-api/offerings/services/offerings-gateway.service';
import { LePurchaseOrdersGatewayService } from './le-api/purchase-orders/services/purchase-orders-gateway.service';
import { LeSalesInvoicesGatewayService } from './le-api/sales-invoices/services/le-sales-invoices-gateway.service';
import { SupplierBillingGatewayService } from './le-api/supplier-billing/services/supplier-billing-gateway.service';
import { SuppliersGatewayService } from './le-api/suppliers/services/suppliers-gateway.service';
import { OrgAttributeTemplatesGatewayService } from './org-api/attribute-templates/services/attribute-templates-gateway.service';
import { CatalogChannelsGatewayService } from './org-api/catalog-channels/services/catalog-channels-gateway.service';
import { CatalogsGatewayService } from './org-api/catalogs/services/catalogs-gateway.service';
import { CategoriesGatewayService } from './org-api/categories/services/categories-gateway.service';
import { CompaniesGatewayService } from './org-api/companies/services/companies-gateway.service';
import { CostCategoriesGatewayService } from './org-api/cost-categories/services/cost-categories-gateway.service';
import { OrgDimensionTemplatesGatewayService } from './org-api/dimension-templates/services/dimension-templates-gateway.service';
import { InventoryItemsGatewayService as OrgInventoryItemsGatewayService } from './org-api/inventory-items/services/inventory-items-gateway.service';
import { LegalEntityPartiesGatewayService } from './org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import { OrgOfferingsGatewayService } from './org-api/offerings/services/offerings-gateway.service';
import { PackagingTypesGatewayService } from './org-api/packaging-types/services/packaging-types-gateway.service';
import { PaymentTermsGatewayService } from './org-api/payment-terms/services/payment-terms-gateway.service';
import { PeopleGatewayService } from './org-api/people/services/people-gateway.service';
import { PurchasingGroupsGatewayService } from './org-api/purchasing-groups/services/purchasing-groups-gateway.service';
import { OrgSalesInvoicesGatewayService } from './org-api/sales-invoices/services/org-sales-invoices-gateway.service';
import { StorageTypesGatewayService } from './org-api/storage-types/services/storage-types-gateway.service';
import { StructureReferencesGatewayService } from './org-api/structure-references/services/structure-references-gateway.service';
import { OrgSuppliersGatewayService } from './org-api/suppliers/services/org-suppliers-gateway.service';
import { OrgSupplierSettingsGatewayService } from './org-api/suppliers/settings/services/org-supplier-settings-gateway.service';
import { TaxClassesGatewayService } from './org-api/tax-classes/services/tax-classes-gateway.service';
import { TaxComponentsGatewayService } from './org-api/tax-components/services/tax-components-gateway.service';
import { TaxGroupsGatewayService } from './org-api/tax-groups/services/tax-groups-gateway.service';
import { TaxJurisdictionsGatewayService } from './org-api/tax-jurisdictions/services/tax-jurisdictions-gateway.service';
import { TransportDocumentRulesGatewayService } from './org-api/transport-document-rules/services/transport-document-rules-gateway.service';
import { UomGatewayService } from './org-api/uom/services/uom-gateway.service';
import { PoSupplierItemsGatewayService } from './po-api/suppliers/items/services/po-supplier-items-gateway.service';
import { PoSupplierPricesGatewayService } from './po-api/suppliers/prices/services/po-supplier-prices-gateway.service';
import { PoSupplierQuotationsGatewayService } from './po-api/suppliers/quotations/services/po-supplier-quotations-gateway.service';
import { PoSupplierSourcingRulesGatewayService } from './po-api/suppliers/sourcing-rules/services/po-supplier-sourcing-rules-gateway.service';
import { SelectApiGatewayService } from './select-api/services/select-api-gateway.service';
import { SiteAttributeTemplatesGatewayService } from './site-api/attribute-templates/services/attribute-templates-gateway.service';
import { CartsGatewayService } from './site-api/carts/services/carts-gateway.service';
import { SiteCatalogChannelsGatewayService } from './site-api/catalog-channels/services/catalog-channels-gateway.service';
import { SiteCatalogsGatewayService } from './site-api/catalogs/services/catalogs-gateway.service';
import { CustomersGatewayService } from './site-api/customers/services/customers-gateway.service';
import { SiteDimensionTemplatesGatewayService } from './site-api/dimension-templates/services/dimension-templates-gateway.service';
import { GoodsReceiptsGatewayService } from './site-api/goods-receipts/services/goods-receipts-gateway.service';
import { InboundDeliveriesGatewayService } from './site-api/inbound-deliveries/services/inbound-deliveries-gateway.service';
import { InventoryItemQuantsGatewayService } from './site-api/inventory-item-quants/services/inventory-item-quants-gateway.service';
import { SiteInventoryItemPricesGatewayService } from './site-api/inventory-items/services/inventory-item-prices-gateway.service';
import { SiteInventoryItemsGatewayService } from './site-api/inventory-items/services/inventory-items-gateway.service';
import { LocationsGatewayService } from './site-api/locations/services/locations-gateway.service';
import { SiteOfferingsGatewayService } from './site-api/offerings/services/offerings-gateway.service';
import { OrderShipmentsGatewayService } from './site-api/orders/services/order-shipments-gateway.service';
import { OrdersGatewayService } from './site-api/orders/services/orders-gateway.service';
import { PosTerminalsGatewayService } from './site-api/pos-terminals/services/pos-terminals-gateway.service';
import { PurchaseOrdersGatewayService } from './site-api/purchase-orders/services/purchase-orders-gateway.service';
import { PurchasesGatewayService } from './site-api/purchases/services/purchases-gateway.service';
import { SalesInvoicesGatewayService } from './site-api/sales-invoices/services/sales-invoices-gateway.service';
import { StockAdjustmentsGatewayService } from './site-api/stock-adjustments/services/stock-adjustments-gateway.service';
import { StockTransfersGatewayService } from './site-api/stock-transfers/services/stock-transfers-gateway.service';

const services = [
  CategoriesGatewayService,
  OrgOfferingsGatewayService,
  LeOfferingsGatewayService,
  SiteOfferingsGatewayService,
  InventoryItemQuantsGatewayService,
  CostCategoriesGatewayService,
  LeInventoryItemsGatewayService,
  LeInventoryItemPricesGatewayService,
  SiteInventoryItemPricesGatewayService,
  CartsGatewayService,
  LeCartsGatewayService,
  CustomersGatewayService,
  GoodsReceiptsGatewayService,
  LeGoodsReceiptsGatewayService,
  InboundDeliveriesGatewayService,
  LeInboundDeliveriesGatewayService,
  SiteInventoryItemsGatewayService,
  LocationsGatewayService,
  CatalogChannelsGatewayService,
  LeCatalogChannelsGatewayService,
  SiteCatalogChannelsGatewayService,
  CatalogsGatewayService,
  LeCatalogsGatewayService,
  SiteCatalogsGatewayService,
  OrdersGatewayService,
  OrderShipmentsGatewayService,
  PosTerminalsGatewayService,
  PurchaseOrdersGatewayService,
  LePurchaseOrdersGatewayService,
  PurchaseOrderDocumentsService,
  SupplierBillingDocumentsService,
  SalesInvoiceDocumentsService,
  SalesInvoiceNamesService,
  LeSalesInvoicesGatewayService,
  OrgSalesInvoicesGatewayService,
  SalesInvoicesGatewayService,
  PurchasesGatewayService,
  PurchaseNamesService,
  StockAdjustmentsGatewayService,
  StockTransfersGatewayService,
  StockTransferDeliveryNoteService,
  StockTransferNamesService,
  PoSupplierPricesGatewayService,
  PoSupplierItemsGatewayService,
  PoSupplierSourcingRulesGatewayService,
  PoSupplierQuotationsGatewayService,
  SupplierBillingGatewayService,
  SuppliersGatewayService,
  OrgInventoryItemsGatewayService,
  PeopleGatewayService,
  CompaniesGatewayService,
  LegalEntityPartiesGatewayService,
  LeEntityDetailsGatewayService,
  PaymentTermsGatewayService,
  OrgSuppliersGatewayService,
  OrgSupplierSettingsGatewayService,
  PurchasingGroupsGatewayService,
  StructureReferencesGatewayService,
  StorageTypesGatewayService,
  PackagingTypesGatewayService,
  TransportDocumentRulesGatewayService,
  TaxClassesGatewayService,
  TaxComponentsGatewayService,
  TaxJurisdictionsGatewayService,
  OrgAttributeTemplatesGatewayService,
  OrgDimensionTemplatesGatewayService,
  LeAttributeTemplatesGatewayService,
  LeDimensionTemplatesGatewayService,
  SiteAttributeTemplatesGatewayService,
  SiteDimensionTemplatesGatewayService,
  TaxGroupsGatewayService,
  UomGatewayService,
  SelectApiGatewayService,
];

// Every commerce gateway service, and nothing else
@Module({
  imports: [
    SiteDomainModule,
    LegalEntityDomainModule,
    AppDomainModule,
    PayoutChannelDomainModule,
    PaymentGatewayConfigDomainModule,
    UserDomainModule,
    OrganizationDomainModule,
    PurchasingOrganizationDomainModule,
    LogisticsProviderAccountDomainModule,
    LogisticsGatewayServicesModule,
  ],
  providers: [...services, ScopedNatsClientService],
  exports: services,
})
export class CommerceGatewayServicesModule {}
