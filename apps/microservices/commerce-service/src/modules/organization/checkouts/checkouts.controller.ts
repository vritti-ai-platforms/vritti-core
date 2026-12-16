import {
  ChangeShopperCheckoutAddressDto,
  ChangeShopperCheckoutContactDto,
  PayCheckoutDto,
  ShopperCheckoutDto,
  ShopperCheckoutsDto,
  StartShopperCheckoutDto,
} from '@domain/checkouts/dto/request/shopper-checkout-request.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { PaymentIntentDto } from '@/common/clients/payments.types';
import type { CheckoutViewDto } from './dto/entity/checkout-view.dto';
import { CheckoutsService } from './services/checkouts.service';

@Controller()
export class CheckoutsController {
  private readonly logger = new Logger(CheckoutsController.name);

  constructor(private readonly service: CheckoutsService) {}

  // Freezes the shopper's carts at the chosen stores into one checkout; payment intents are opened for it separately
  @MessagePattern({ cmd: 'org.checkouts.start' })
  start(@Payload() dto: StartShopperCheckoutDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<CheckoutViewDto> {
    this.logger.log(`org.checkouts.start — party: ${dto.partyId}`);
    return this.service.start(dto, headers);
  }

  // Opens a payment for an open checkout through the gateway the shopper picked
  @MessagePattern({ cmd: 'org.checkouts.pay' })
  pay(@Payload() dto: PayCheckoutDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<PaymentIntentDto> {
    this.logger.log(`org.checkouts.pay — checkout: ${dto.checkoutId}, gateway: ${dto.gatewayCode}`);
    return this.service.pay(dto, headers);
  }

  // Abandons an unpaid checkout at the shopper's request
  @MessagePattern({ cmd: 'org.checkouts.cancel' })
  cancel(@Payload() dto: ShopperCheckoutDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<CheckoutViewDto> {
    this.logger.log(`org.checkouts.cancel — checkout: ${dto.checkoutId}`);
    return this.service.cancel(dto, headers);
  }

  // Delivers an open checkout to another of the party's saved addresses
  @MessagePattern({ cmd: 'org.checkouts.changeAddress' })
  changeAddress(
    @Payload() dto: ChangeShopperCheckoutAddressDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CheckoutViewDto> {
    this.logger.log(`org.checkouts.changeAddress — checkout: ${dto.checkoutId}`);
    return this.service.changeAddress(dto, headers);
  }

  // Changes who an open checkout's orders are for — the contact it holds, not the party's profile
  @MessagePattern({ cmd: 'org.checkouts.changeContact' })
  changeContact(
    @Payload() dto: ChangeShopperCheckoutContactDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CheckoutViewDto> {
    this.logger.log(`org.checkouts.changeContact — checkout: ${dto.checkoutId}`);
    return this.service.changeContact(dto, headers);
  }

  // Returns where a checkout stands, with its payment and the orders it has become
  @MessagePattern({ cmd: 'org.checkouts.get' })
  get(@Payload() dto: ShopperCheckoutDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<CheckoutViewDto> {
    this.logger.log(`org.checkouts.get — checkout: ${dto.checkoutId}`);
    return this.service.findView(dto, headers);
  }

  // Returns the party's open checkout, if any — at most one
  @MessagePattern({ cmd: 'org.checkouts.findOpen' })
  findOpen(
    @Payload() dto: ShopperCheckoutsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ checkout: CheckoutViewDto | null }> {
    this.logger.log(`org.checkouts.findOpen — party: ${dto.partyId}`);
    return this.service.findOpen(dto, headers);
  }
}
