import { Module } from '@nestjs/common';
import { CommerceGatewayServicesModule } from './commerce-gateway-services.module';
import { OfferingsAppResolver } from './org-api/offerings/offerings.app.resolver';
import { PeopleAppResolver } from './org-api/people/people.app.resolver';
import { CartsAppResolver } from './so-api/carts/carts.app.resolver';
import { StorefrontCatalogAppResolver } from './so-api/storefront/storefront-catalog.app.resolver';
import { WishlistAppResolver } from './so-api/wishlist/wishlist.app.resolver';

// The external-app GraphQL surface for commerce
@Module({
  imports: [CommerceGatewayServicesModule],
  providers: [
    // Organization (org-api/)
    OfferingsAppResolver,
    PeopleAppResolver,
    // Sales organization (so-api/)
    CartsAppResolver,
    StorefrontCatalogAppResolver,
    WishlistAppResolver,
  ],
})
export class CommerceAppGatewayModule {}
