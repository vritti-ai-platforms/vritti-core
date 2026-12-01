import { InventoryItemLedgerDomainModule } from '@domain/inventory-item-ledger/inventory-item-ledger.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { OfferingBomDomainModule } from '@domain/offering-bom/offering-bom.module';
import { OrdersDomainModule } from '@domain/orders/orders.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { OrderAllocationsDomainService } from './services/order-allocations.service';

@Module({
  imports: [
    OrdersDomainModule,
    OfferingBomDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemLedgerDomainModule,
    LocationsDomainModule,
    UomConversionsDomainModule,
  ],
  providers: [OrderAllocationsDomainService],
  exports: [OrderAllocationsDomainService],
})
export class OrderAllocationsDomainModule {}
