import { CatalogsDomainModule } from '@domain/catalogs/catalogs.module';
import { Module } from '@nestjs/common';
import { StorefrontPricingService } from './services/storefront-pricing.service';
import { SoStorefrontController } from './storefront.controller';

@Module({
  imports: [CatalogsDomainModule],
  controllers: [SoStorefrontController],
  providers: [StorefrontPricingService],
  exports: [StorefrontPricingService],
})
export class SoStorefrontModule {}
