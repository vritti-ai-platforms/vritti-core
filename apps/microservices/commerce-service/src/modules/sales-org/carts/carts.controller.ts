import type {
  CartDetailDto,
  CartDto,
  CartItemDto,
  StaffCartItemDto as StaffCartLineDto,
} from '@domain/carts/dto/entity/cart.dto';
import type { CartCountsDto } from '@domain/carts/dto/entity/cart-counts.dto';
import {
  AddCartItemDto,
  CartScopeDto,
  GetCartDto,
  RemoveCartItemDto,
  SelectCartSiteDto,
  StaffCartItemDto,
  StaffCartItemQuantityDto,
  UpdateCartItemDto,
} from '@domain/carts/dto/request/cart-request.dto';
import type { CartScope } from '@domain/carts/repositories/carts.repository';
import { CartsDomainService } from '@domain/carts/services/carts.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders, NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import { type ShopperCart, SoCartsService } from './services/so-carts.service';

// The cart a request names: the sales organization it runs as, its legal entity, and the channel in the payload
function scopeOf(headers: NatsHeaders, distributionChannelId: string): CartScope {
  return { salesOrganizationId: headers.salesOrgId, legalEntityId: headers.legalEntityId, distributionChannelId };
}

@Controller()
export class SoCartsController {
  private readonly logger = new Logger(SoCartsController.name);

  constructor(
    private readonly carts: CartsDomainService,
    private readonly service: SoCartsService,
  ) {}

  @MessagePattern({ cmd: 'so.carts.create' })
  async create(
    @Payload() dto: CartScopeDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`so.carts.create — party: ${dto.partyId}`);
    const { cart, opened } = await this.carts.open(scopeOf(headers, dto.distributionChannelId), dto.partyId);
    return {
      success: true,
      message: opened ? 'Cart opened.' : 'They already have a cart here.',
      data: { id: cart.id },
    };
  }

  @MessagePattern({ cmd: 'so.carts.items.add' })
  addItem(
    @Payload() dto: AddCartItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CartDto> {
    this.logger.log(`so.carts.items.add — party: ${dto.partyId}, code: ${dto.code}`);
    return this.service.addItem(scopeOf(headers, dto.distributionChannelId), dto.partyId, dto, sites);
  }

  @MessagePattern({ cmd: 'so.carts.items.addForCart' })
  addItemForCart(
    @Payload() dto: StaffCartItemQuantityDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CartDto> {
    this.logger.log(`so.carts.items.addForCart — cart: ${dto.cartId}, variant: ${dto.offeringVariantId}`);
    return this.service.addItemToCart(dto.cartId, dto, sites);
  }

  @MessagePattern({ cmd: 'so.carts.items.update' })
  updateItem(
    @Payload() dto: UpdateCartItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CartDto> {
    this.logger.log(`so.carts.items.update — party: ${dto.partyId}, code: ${dto.code}`);
    return this.service.updateItem(scopeOf(headers, dto.distributionChannelId), dto.partyId, dto, sites);
  }

  @MessagePattern({ cmd: 'so.carts.items.updateForCart' })
  updateItemForCart(
    @Payload() dto: StaffCartItemQuantityDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CartDto> {
    this.logger.log(`so.carts.items.updateForCart — cart: ${dto.cartId}, variant: ${dto.offeringVariantId}`);
    return this.service.updateItemInCart(dto.cartId, dto, sites);
  }

  // Sets the store the shopper buys from, or clears it
  @MessagePattern({ cmd: 'so.carts.selectSite' })
  selectSite(
    @Payload() dto: SelectCartSiteDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CartDto> {
    this.logger.log(`so.carts.selectSite — party: ${dto.partyId}, site: ${dto.siteId}`);
    return this.service.selectSite(scopeOf(headers, dto.distributionChannelId), dto.partyId, dto.siteId, sites);
  }

  @MessagePattern({ cmd: 'so.carts.clear' })
  clear(@Payload() dto: CartScopeDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`so.carts.clear — party: ${dto.partyId}`);
    return this.carts.clear(scopeOf(headers, dto.distributionChannelId), dto.partyId);
  }

  @MessagePattern({ cmd: 'so.carts.findById' })
  findById(@Payload() data: { id: string }): Promise<CartDetailDto> {
    this.logger.log(`so.carts.findById — id: ${data.id}`);
    return this.carts.findById(data.id);
  }

  @MessagePattern({ cmd: 'so.carts.table' })
  table(@Payload() state: TableState): Promise<{ result: CartDetailDto[]; count: number }> {
    this.logger.log('so.carts.table');
    return this.carts.findForTable(state);
  }

  @MessagePattern({ cmd: 'so.carts.items.table' })
  itemsTable(
    @Payload() data: { cartId: string } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<{ result: CartItemDto[]; count: number }> {
    const { cartId, ...state } = data;
    this.logger.log(`so.carts.items.table — cart: ${cartId}`);
    return this.service.findItemsForTable(cartId, state as TableState, sites);
  }

  @MessagePattern({ cmd: 'so.carts.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<CartCountsDto> {
    this.logger.log(`so.carts.findCounts — id: ${data.id}`);
    return this.carts.findCounts(data.id);
  }

  // The shopper's cart, priced from the channel's catalog
  @MessagePattern({ cmd: 'so.carts.get' })
  get(
    @Payload() dto: GetCartDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<ShopperCart> {
    this.logger.log(`so.carts.get — party: ${dto.partyId}`);
    return this.service.find(scopeOf(headers, dto.distributionChannelId), dto, sites, headers);
  }

  @MessagePattern({ cmd: 'so.carts.quantities' })
  quantities(
    @Payload() dto: CartScopeDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ code: string; quantity: number }[]> {
    this.logger.log(`so.carts.quantities — party: ${dto.partyId}`);
    return this.carts.findQuantities(scopeOf(headers, dto.distributionChannelId), dto.partyId);
  }

  @MessagePattern({ cmd: 'so.carts.findItemsById' })
  findItemsById(@Payload() data: { id: string }, @RpcSiteContexts() sites: NatsSiteContext[]): Promise<CartDto> {
    this.logger.log(`so.carts.findItemsById — id: ${data.id}`);
    return this.service.findItemsById(data.id, sites);
  }

  // Every cart line a person holds with this sales organization
  @MessagePattern({ cmd: 'so.carts.findAllForParty' })
  findAllForParty(
    @Payload() data: { partyId: string },
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<StaffCartLineDto[]> {
    this.logger.log(`so.carts.findAllForParty — party: ${data.partyId}`);
    return this.service.findAllForParty(data.partyId, sites);
  }

  @MessagePattern({ cmd: 'so.carts.delete' })
  deleteCart(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`so.carts.delete — id: ${data.id}`);
    return this.carts.delete(data.id);
  }

  @MessagePattern({ cmd: 'so.carts.items.remove' })
  removeItem(
    @Payload() dto: RemoveCartItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<CartDto> {
    this.logger.log(`so.carts.items.remove — party: ${dto.partyId}, code: ${dto.code}`);
    return this.service.removeItem(scopeOf(headers, dto.distributionChannelId), dto.partyId, dto.code, sites);
  }

  @MessagePattern({ cmd: 'so.carts.items.removeForCart' })
  removeItemForCart(@Payload() dto: StaffCartItemDto, @RpcSiteContexts() sites: NatsSiteContext[]): Promise<CartDto> {
    this.logger.log(`so.carts.items.removeForCart — cart: ${dto.cartId}, variant: ${dto.offeringVariantId}`);
    return this.service.removeItemFromCart(dto.cartId, dto.offeringVariantId, sites);
  }
}
