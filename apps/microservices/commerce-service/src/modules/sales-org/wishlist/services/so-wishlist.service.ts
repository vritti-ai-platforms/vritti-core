import { WishlistAddResultDto, WishlistItemDto } from '@domain/wishlist/dto/entity/wishlist.dto';
import type { WishlistScopeDto } from '@domain/wishlist/dto/request/wishlist-request.dto';
import { WishlistDomainService } from '@domain/wishlist/services/wishlist.service';
import { Injectable } from '@nestjs/common';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { StorefrontPricingService } from '../../storefront/services/storefront-pricing.service';

// A shopper's wishlist in one storefront, priced from the catalog of the channel that storefront sells through
@Injectable()
export class SoWishlistService {
  constructor(
    private readonly wishlist: WishlistDomainService,
    private readonly pricing: StorefrontPricingService,
  ) {}

  async add(
    salesOrganizationId: string,
    scope: WishlistScopeDto,
    code: string,
    sites: NatsSiteContext[],
  ): Promise<WishlistAddResultDto> {
    const { alreadyExists } = await this.wishlist.add({ appId: scope.appId, partyId: scope.partyId, code });
    return WishlistAddResultDto.from(alreadyExists, await this.list(salesOrganizationId, scope, sites));
  }

  async list(
    salesOrganizationId: string,
    scope: WishlistScopeDto,
    sites: NatsSiteContext[],
  ): Promise<WishlistItemDto[]> {
    const catalog = await this.pricing.catalogFor(salesOrganizationId, scope.distributionChannelId);
    const lines = await this.wishlist.findLines(scope.appId, scope.partyId);
    const priced = await this.pricing.priceWishlistLines(catalog, scope.partyId, lines, sites);
    return priced.map((row) => WishlistItemDto.from(row));
  }

  async remove(
    salesOrganizationId: string,
    scope: WishlistScopeDto,
    code: string,
    sites: NatsSiteContext[],
  ): Promise<WishlistItemDto[]> {
    await this.wishlist.remove(scope.appId, scope.partyId, code);
    return this.list(salesOrganizationId, scope, sites);
  }
}
