import { ActivitiesDomainModule } from '@domain/activities/activities.module';
import { PurchaseOrderItemsDomainModule } from '@domain/purchase-order-items/purchase-order-items.module';
import { PurchasesDomainModule } from '@domain/purchases/purchases.module';
import { Module } from '@nestjs/common';
import { PurchaseProgressService } from './services/purchase-progress.service';

@Module({
  imports: [ActivitiesDomainModule, PurchasesDomainModule, PurchaseOrderItemsDomainModule],
  providers: [PurchaseProgressService],
  exports: [PurchaseProgressService],
})
export class SitePurchaseProgressModule {}
