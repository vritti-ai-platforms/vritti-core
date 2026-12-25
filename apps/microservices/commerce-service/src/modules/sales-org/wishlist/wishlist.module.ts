import { WishlistDomainModule } from '@domain/wishlist/wishlist.module';
import { Module } from '@nestjs/common';
import { SoStorefrontModule } from '../storefront/storefront.module';
import { SoWishlistService } from './services/so-wishlist.service';
import { SoWishlistController } from './wishlist.controller';

@Module({
  imports: [WishlistDomainModule, SoStorefrontModule],
  controllers: [SoWishlistController],
  providers: [SoWishlistService],
})
export class SoWishlistModule {}
