import { CartsDomainModule } from '@domain/carts/carts.module';
import { Module } from '@nestjs/common';
import { SoStorefrontModule } from '../storefront/storefront.module';
import { SoCartsController } from './carts.controller';
import { SoCartsService } from './services/so-carts.service';

@Module({
  imports: [CartsDomainModule, SoStorefrontModule],
  controllers: [SoCartsController],
  providers: [SoCartsService],
  exports: [SoCartsService],
})
export class SoCartsModule {}
