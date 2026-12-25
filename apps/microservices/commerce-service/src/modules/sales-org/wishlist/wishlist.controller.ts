import type { WishlistAddResultDto, WishlistItemDto } from '@domain/wishlist/dto/entity/wishlist.dto';
import {
  AddWishlistItemDto,
  RemoveWishlistItemDto,
  WishlistScopeDto,
} from '@domain/wishlist/dto/request/wishlist-request.dto';
import { WishlistDomainService } from '@domain/wishlist/services/wishlist.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcSalesOrgId, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import { SoWishlistService } from './services/so-wishlist.service';

@Controller()
export class SoWishlistController {
  private readonly logger = new Logger(SoWishlistController.name);

  constructor(
    private readonly wishlist: WishlistDomainService,
    private readonly service: SoWishlistService,
  ) {}

  @MessagePattern({ cmd: 'so.wishlist.add' })
  add(
    @Payload() dto: AddWishlistItemDto,
    @RpcSalesOrgId() salesOrgId: string,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<WishlistAddResultDto> {
    this.logger.log(`so.wishlist.add — party: ${dto.partyId}, code: ${dto.code}`);
    return this.service.add(salesOrgId, dto, dto.code, sites);
  }

  @MessagePattern({ cmd: 'so.wishlist.list' })
  list(
    @Payload() dto: WishlistScopeDto,
    @RpcSalesOrgId() salesOrgId: string,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<WishlistItemDto[]> {
    this.logger.log(`so.wishlist.list — party: ${dto.partyId}`);
    return this.service.list(salesOrgId, dto, sites);
  }

  // Which products the shopper has saved — codes only, for a product page's Saved state
  @MessagePattern({ cmd: 'so.wishlist.codes' })
  codes(@Payload() data: { appId: string; partyId: string }): Promise<string[]> {
    this.logger.log(`so.wishlist.codes — party: ${data.partyId}`);
    return this.wishlist.findCodes(data.appId, data.partyId);
  }

  @MessagePattern({ cmd: 'so.wishlist.remove' })
  remove(
    @Payload() dto: RemoveWishlistItemDto,
    @RpcSalesOrgId() salesOrgId: string,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<WishlistItemDto[]> {
    this.logger.log(`so.wishlist.remove — party: ${dto.partyId}, code: ${dto.code}`);
    return this.service.remove(salesOrgId, dto, dto.code, sites);
  }
}
