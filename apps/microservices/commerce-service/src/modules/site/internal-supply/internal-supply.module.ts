import { CustomerBillingDomainModule } from '@domain/customer-billing/customer-billing.module';
import { InboundDeliveriesDomainModule } from '@domain/inbound-deliveries/inbound-deliveries.module';
import { InventoryItemLedgerDomainModule } from '@domain/inventory-item-ledger/inventory-item-ledger.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { OrderAllocationsDomainModule } from '@domain/order-allocations/order-allocations.module';
import { OrderDeliveriesDomainModule } from '@domain/order-deliveries/order-deliveries.module';
import { OrdersDomainModule } from '@domain/orders/orders.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { PaymentTermRulesDomainModule } from '@domain/payment-term-rules/payment-term-rules.module';
import { PaymentTermsDomainModule } from '@domain/payment-terms/payment-terms.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchaseOrdersDomainModule } from '@domain/purchase-orders/purchase-orders.module';
import { SiteWorkspacesDomainModule } from '@domain/site-workspaces/site-workspaces.module';
import { SupplierBillingDomainModule } from '@domain/supplier-billing/supplier-billing.module';
import { SupplierLeEnrollmentsDomainModule } from '@domain/supplier-le-enrollments/supplier-le-enrollments.module';
import { TransportDocumentRulesDomainModule } from '@domain/transport-document-rules/transport-document-rules.module';
import { Module } from '@nestjs/common';
import { DeliveryReversalsService } from './services/delivery-reversals.service';
import { InternalShipmentsService } from './services/internal-shipments.service';
import { InternalSupplyService } from './services/internal-supply.service';
import { TransitLossesService } from './services/transit-losses.service';
import { TransportDocumentsService } from './services/transport-documents.service';

@Module({
  imports: [
    PurchaseOrdersDomainModule,
    PurchaseOrderItemsDomainModule,
    SupplierLeEnrollmentsDomainModule,
    PartiesDomainModule,
    OrdersDomainModule,
    OrderDeliveriesDomainModule,
    OrderAllocationsDomainModule,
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
  ],
  providers: [
    InternalSupplyService,
    InternalShipmentsService,
    TransitLossesService,
    DeliveryReversalsService,
    TransportDocumentsService,
  ],
  exports: [
    InternalSupplyService,
    InternalShipmentsService,
    TransitLossesService,
    DeliveryReversalsService,
    TransportDocumentsService,
  ],
})
export class SiteInternalSupplyModule {}
