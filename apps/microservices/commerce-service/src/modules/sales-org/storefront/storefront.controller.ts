import type { ListingFilterDto } from '@domain/catalogs/dto/entity/listing-filter.dto';
import type {
  StorefrontListingsDto as ListingsPageDto,
  StorefrontListingDto,
} from '@domain/catalogs/dto/entity/storefront-listing.dto';
import type { CatalogListingDetailDto } from '@domain/catalogs/dto/entity/variant-options.dto';
import {
  CatalogStorefrontDomainService,
  type StorefrontBuyer,
} from '@domain/catalogs/services/catalog-storefront.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcSalesOrgId, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import {
  StorefrontListingByCodeDto,
  StorefrontListingsByCodesDto,
  StorefrontListingsDto,
  StorefrontScopeDto,
} from './dto/storefront-request.dto';
import { StorefrontPricingService } from './services/storefront-pricing.service';

// Who a read is priced for: the shopper and the store they chose when known, on today's date at the delivering sites
function buyerOf(scope: StorefrontScopeDto, sites: NatsSiteContext[]): StorefrontBuyer {
  return {
    partyId: scope.partyId ?? null,
    siteId: scope.siteId ?? null,
    onDate: StorefrontPricingService.todayAt(sites),
    siteLocations: StorefrontPricingService.locationsOf(sites),
  };
}

// What a storefront shows of the catalog its sales organization sells from through a channel
@Controller()
export class SoStorefrontController {
  private readonly logger = new Logger(SoStorefrontController.name);

  constructor(
    private readonly pricing: StorefrontPricingService,
    private readonly storefront: CatalogStorefrontDomainService,
  ) {}

  // One page of what the channel's catalog offers
  @MessagePattern({ cmd: 'so.storefront.listings' })
  async listings(
    @Payload() dto: StorefrontListingsDto,
    @RpcSalesOrgId() salesOrgId: string,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<ListingsPageDto> {
    this.logger.log(`so.storefront.listings — channel: ${dto.distributionChannelId}`);
    const catalog = await this.pricing.catalogFor(salesOrgId, dto.distributionChannelId);
    return this.storefront.findListings(catalog, buyerOf(dto, sites), dto.query);
  }

  // One listing by code, with the axes a product page switches on
  @MessagePattern({ cmd: 'so.storefront.listingByCode' })
  async listingByCode(
    @Payload() dto: StorefrontListingByCodeDto,
    @RpcSalesOrgId() salesOrgId: string,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CatalogListingDetailDto | null> {
    this.logger.log(`so.storefront.listingByCode — code: ${dto.code}`);
    const catalog = await this.pricing.catalogFor(salesOrgId, dto.distributionChannelId);
    return this.storefront.findListingByCode(catalog, buyerOf(dto, sites), dto.code);
  }

  // Prices variants the caller already holds
  @MessagePattern({ cmd: 'so.storefront.listingsByCodes' })
  async listingsByCodes(
    @Payload() dto: StorefrontListingsByCodesDto,
    @RpcSalesOrgId() salesOrgId: string,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<StorefrontListingDto[]> {
    this.logger.log(`so.storefront.listingsByCodes — codes: ${dto.codes.length}`);
    const catalog = await this.pricing.catalogFor(salesOrgId, dto.distributionChannelId);
    return this.storefront.findListingsByCodes(catalog, buyerOf(dto, sites), dto.codes, dto.filters);
  }

  // The filter rail of the channel's catalog
  @MessagePattern({ cmd: 'so.storefront.filters' })
  async filters(@Payload() dto: StorefrontScopeDto, @RpcSalesOrgId() salesOrgId: string): Promise<ListingFilterDto[]> {
    this.logger.log(`so.storefront.filters — channel: ${dto.distributionChannelId}`);
    const catalog = await this.pricing.catalogFor(salesOrgId, dto.distributionChannelId);
    return this.storefront.findFilters(catalog);
  }
}
