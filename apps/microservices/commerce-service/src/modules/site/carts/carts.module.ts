import { CartsDomainModule } from '@domain/carts/carts.module';
import { Module } from '@nestjs/common';
import { CartsController } from './carts.controller';
import { SiteCartsService } from './services/site-carts.service';

@Module({
  imports: [CartsDomainModule],
  controllers: [CartsController],
  providers: [SiteCartsService],
})
export class SiteCartsModule {}
