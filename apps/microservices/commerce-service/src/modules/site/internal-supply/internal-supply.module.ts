import { CatalogsDomainModule } from '@domain/catalogs/catalogs.module';
import { CustomerBillingDomainModule } from '@domain/customer-billing/customer-billing.module';
import { DeliveryAllocationsDomainModule } from '@domain/delivery-allocations/delivery-allocations.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemLedgerDomainModule } from '@domain/inventory-item-ledger/inventory-item-ledger.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { OrdersDomainModule } from '@domain/orders/orders.module';
import { OutboundDeliveriesDomainModule } from '@domain/outbound-deliveries/outbound-deliveries.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PaymentTermRulesDomainModule } from '@domain/payment-term-rules/payment-term-rules.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { SiteWorkspacesDomainModule } from '@domain/site-workspaces/site-workspaces.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { TaxGroupsDomainModule } from '@domain/tax-groups/tax-groups.module';
import { TransportDocumentRulesDomainModule } from '@domain/transport-document-rules/transport-document-rules.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { InternalSupplyController } from './internal-supply.controller';
import { InternalShipmentsService } from './services/internal-shipments.service';
import { InternalSupplyService } from './services/internal-supply.service';
import { OutboundDeliveryReversalsService } from './services/outbound-delivery-reversals.service';
import { TransitLossesService } from './services/transit-losses.service';
import { TransportDocumentsService } from './services/transport-documents.service';

@Module({
  imports: [
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    SupplierLeEnrollmentsDomainModule,
    PartiesDomainModule,
    OrdersDomainModule,
    OutboundDeliveriesDomainModule,
    DeliveryAllocationsDomainModule,
    InventoryItemQuantsDomainModule,
    SiteWorkspacesDomainModule,
    InventoryItemLedgerDomainModule,
    LocationsDomainModule,
    InboundDeliveriesDomainModule,
    CustomerBillingDomainModule,
    SupplierBillingDomainModule,
    PaymentTermsDomainModule,
    PaymentTermRulesDomainModule,
    TransportDocumentRulesDomainModule,
    TaxGroupsDomainModule,
    CatalogsDomainModule,
    InventoryItemSitesDomainModule,
    UomConversionsDomainModule,
  ],
  controllers: [InternalSupplyController],
  providers: [
    InternalSupplyService,
    InternalShipmentsService,
    TransitLossesService,
    OutboundDeliveryReversalsService,
    TransportDocumentsService,
  ],
  exports: [
    InternalSupplyService,
    InternalShipmentsService,
    TransitLossesService,
    OutboundDeliveryReversalsService,
    TransportDocumentsService,
  ],
})
export class SiteInternalSupplyModule {}
