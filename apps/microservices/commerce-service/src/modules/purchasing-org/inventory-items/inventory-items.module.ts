import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { PurchasingGroupsDomainModule } from '@domain/purchasing-groups/purchasing-groups.module';
import { Module } from '@nestjs/common';
import { PoInventoryItemSitesController } from './sites/po-inventory-item-sites.controller';
import { PoInventoryItemSitesService } from './sites/services/po-inventory-item-sites.service';

@Module({
  imports: [InventoryItemSitesDomainModule, PurchasingGroupsDomainModule],
  controllers: [PoInventoryItemSitesController],
  providers: [PoInventoryItemSitesService],
})
export class PoInventoryItemsModule {}
