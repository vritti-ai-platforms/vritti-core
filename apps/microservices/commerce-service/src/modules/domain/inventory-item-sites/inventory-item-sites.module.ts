import { Module } from '@nestjs/common';
import { InventoryItemSitesDomainRepository } from './repositories/inventory-item-sites.repository';
import { ItemValuationDomainRepository } from './repositories/item-valuation.repository';
import { InventoryItemSitesDomainService } from './services/inventory-item-sites.service';
import { ItemValuationDomainService } from './services/item-valuation.service';

@Module({
  providers: [
    InventoryItemSitesDomainService,
    ItemValuationDomainService,
    InventoryItemSitesDomainRepository,
    ItemValuationDomainRepository,
  ],
  exports: [InventoryItemSitesDomainService, ItemValuationDomainService, InventoryItemSitesDomainRepository],
})
export class InventoryItemSitesDomainModule {}
