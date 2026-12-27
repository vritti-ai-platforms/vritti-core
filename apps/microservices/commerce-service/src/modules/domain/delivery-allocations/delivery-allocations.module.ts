import { InventoryItemLedgerDomainModule } from '@domain/inventory-item-ledger/inventory-item-ledger.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { LocationsDomainModule } from '@domain/locations/locations.module';
import { UomConversionsDomainModule } from '@domain/uom-conversions/uom-conversions.module';
import { Module } from '@nestjs/common';
import { DeliveryAllocationsDomainRepository } from './repositories/delivery-allocations.repository';
import { DeliveryAllocationsDomainService } from './services/delivery-allocations.service';

@Module({
  imports: [
    InventoryItemQuantsDomainModule,
    InventoryItemLedgerDomainModule,
    InventoryItemSitesDomainModule,
    LocationsDomainModule,
    UomConversionsDomainModule,
  ],
  providers: [DeliveryAllocationsDomainService, DeliveryAllocationsDomainRepository],
  exports: [DeliveryAllocationsDomainService, DeliveryAllocationsDomainRepository],
})
export class DeliveryAllocationsDomainModule {}
