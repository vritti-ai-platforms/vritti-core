import { CatalogsDomainModule } from '@domain/catalogs/catalogs.module';
import { CustomersDomainModule } from '@domain/customers/customers.module';
import { ExchangeRatesDomainModule } from '@domain/exchange-rates/exchange-rates.module';
import { InventoryItemSitesDomainModule } from '@domain/inventory-item-sites/inventory-item-sites.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { SiteWorkspacesDomainModule } from '@domain/site-workspaces/site-workspaces.module';
import { TaxGroupsDomainModule } from '@domain/tax-groups/tax-groups.module';
import { Module } from '@nestjs/common';
import { StorefrontPricingService } from './services/storefront-pricing.service';
import { SoStorefrontController } from './storefront.controller';

@Module({
  imports: [
    ExchangeRatesDomainModule,
    CatalogsDomainModule,
    PartiesDomainModule,
    CustomersDomainModule,
    TaxGroupsDomainModule,
    InventoryItemSitesDomainModule,
    SiteWorkspacesDomainModule,
  ],
  controllers: [SoStorefrontController],
  providers: [StorefrontPricingService],
  exports: [StorefrontPricingService],
})
export class SoStorefrontModule {}
