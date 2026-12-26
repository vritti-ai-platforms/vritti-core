import { Logger } from '@nestjs/common';
import { Args, ID, Int, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { AppTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OptionalPartyId } from '@/security/decorators';
import { CatalogListing } from './graphql/catalog-listing.type';
import {
  CatalogListingDetail,
  CatalogListings,
  FilterInput,
  type ListingFilter,
  ListingSort,
} from './graphql/catalog-listings.type';
import { StorefrontGatewayService } from './services/storefront-gateway.service';

// What a storefront shows of the catalog its sales organization sells from through a channel. The request is signed for
// the sales organization; the channel is named on each query
@Resolver(() => CatalogListings)
@Require(AuthType.App, AppTypeValues.GRAPHQL)
@RequireFeature(SO_CATALOGS.featureCode)
export class StorefrontCatalogAppResolver {
  private readonly logger = new Logger(StorefrontCatalogAppResolver.name);

  constructor(private readonly service: StorefrontGatewayService) {}

  // One page of what the channel's catalog offers, each at the price its pricing scheme gives the shopper
  @Query(() => CatalogListings, { name: 'catalogListings' })
  @RequirePermission(SO_CATALOGS.storefront)
  catalogListings(
    @OptionalPartyId() partyId: string | undefined,
    @Args({ name: 'channelId', type: () => ID }) channelId: string,
    @Args({ name: 'filters', type: () => [FilterInput], nullable: true }) filters?: FilterInput[],
    @Args({ name: 'page', type: () => Int, nullable: true }) page?: number,
    @Args({ name: 'perPage', type: () => Int, nullable: true }) perPage?: number,
    @Args({ name: 'sort', type: () => ListingSort, nullable: true }) sort?: ListingSort,
  ): Promise<CatalogListings> {
    this.logger.log(`QUERY catalogListings — page: ${page ?? 1}, filters: ${filters?.length ?? 0}`);
    return this.service.findListings({ channelId, partyId }, { filters, page, perPage, sort });
  }

  // One listing by code, with the variant options a product page switches flavour and size on
  @Query(() => CatalogListingDetail, { name: 'catalogListingByCode', nullable: true })
  @RequirePermission(SO_CATALOGS.storefront)
  catalogListingByCode(
    @OptionalPartyId() partyId: string | undefined,
    @Args({ name: 'channelId', type: () => ID }) channelId: string,
    @Args({ name: 'code', type: () => String }) code: string,
  ): Promise<CatalogListingDetail | null> {
    this.logger.log(`QUERY catalogListingByCode — code: ${code}`);
    return this.service.findListingByCode({ channelId, partyId }, code);
  }

  // The same range narrowed to variants the caller already holds — reconciling a wishlist or a cart
  @Query(() => [CatalogListing], { name: 'catalogListingsByCodes' })
  @RequirePermission(SO_CATALOGS.storefront)
  catalogListingsByCodes(
    @OptionalPartyId() partyId: string | undefined,
    @Args({ name: 'channelId', type: () => ID }) channelId: string,
    @Args({ name: 'codes', type: () => [String] }) codes: string[],
    @Args({ name: 'filters', type: () => [FilterInput], nullable: true }) filters?: FilterInput[],
  ): Promise<CatalogListing[]> {
    this.logger.log(`QUERY catalogListingsByCodes — ${codes.length} codes`);
    return this.service.findListingsByCodes({ channelId, partyId }, codes, filters ?? []);
  }

  // `filters` hangs off CatalogListings rather than riding in its payload, so a caller that only wants prices never
  // pays for the filter rail
  @ResolveField('filters')
  filters(@Parent() parent: CatalogListings): Promise<ListingFilter[]> {
    return this.service.findFilters(parent.channelId);
  }
}
