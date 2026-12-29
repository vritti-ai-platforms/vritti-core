import { ExchangeRatesDomainModule } from '@domain/exchange-rates/exchange-rates.module';
import { ImportConsignmentsDomainModule } from '@domain/import-consignments/import-consignments.module';
import { InventoryItemQuantsDomainModule } from '@domain/inventory-item-quants/inventory-item-quants.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { Module } from '@nestjs/common';
import { ImportLandingService } from './services/import-landing.service';

@Module({
  imports: [
    ImportConsignmentsDomainModule,
    ExchangeRatesDomainModule,
    InventoryItemQuantsDomainModule,
    InventoryItemSitesDomainModule,
  ],
  providers: [ImportLandingService],
  exports: [ImportLandingService],
})
export class SiteImportLandingModule {}
