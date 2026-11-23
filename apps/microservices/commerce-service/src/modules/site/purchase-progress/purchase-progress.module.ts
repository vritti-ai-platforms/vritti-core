import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { Module } from '@nestjs/common';
import { PurchaseProgressService } from './services/purchase-progress.service';

@Module({
  imports: [PurchasesDomainModule, PurchaseOrderItemsDomainModule],
  providers: [PurchaseProgressService],
  exports: [PurchaseProgressService],
})
export class SitePurchaseProgressModule {}
