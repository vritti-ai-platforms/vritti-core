import { CatalogsDomainModule } from '@domain/catalogs/catalogs.module';
import { PartiesDomainModule } from '@domain/parties/parties.module';
import { TaxGroupsDomainModule } from '@domain/tax-groups/tax-groups.module';
import { Module } from '@nestjs/common';
import { StorefrontPricingService } from './services/storefront-pricing.service';
import { SoStorefrontController } from './storefront.controller';

@Module({
  imports: [CatalogsDomainModule, PartiesDomainModule, TaxGroupsDomainModule],
  controllers: [SoStorefrontController],
  providers: [StorefrontPricingService],
  exports: [StorefrontPricingService],
})
export class SoStorefrontModule {}
