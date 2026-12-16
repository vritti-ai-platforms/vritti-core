import type { PaymentGatewayConfigDto } from '@domain/gateway-configs/dto/entity/payment-gateway-config.dto';
import { CreatePaymentGatewayConfigDto } from '@domain/gateway-configs/dto/request/create-payment-gateway-config.dto';
import { GatewayConfigIdDto } from '@domain/gateway-configs/dto/request/gateway-config-id.dto';
import { GatewayConfigsTableDto } from '@domain/gateway-configs/dto/request/gateway-configs-table.dto';
import { UpdatePaymentGatewayCheckoutModeDto } from '@domain/gateway-configs/dto/request/update-payment-gateway-checkout-mode.dto';
import type { PaymentGatewayConfigVerificationResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-config-verification-response.dto';
import type { PaymentGatewayConfigsPageResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-configs-page-response.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { GatewayConfigsRootService } from './services/gateway-configs-root.service';

@Controller()
export class GatewayConfigsRootController {
  private readonly logger = new Logger(GatewayConfigsRootController.name);

  constructor(private readonly service: GatewayConfigsRootService) {}

  // Connects one of the organization's own gateways once the gateway accepts its keys
  @MessagePattern({ cmd: 'payments.gatewayConfigs.create' })
  create(
    @Payload() dto: CreatePaymentGatewayConfigDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    this.logger.log(`gatewayConfigs.create — gateway: ${dto.gatewayCode}`);
    return this.service.create(headers.orgId, dto);
  }

  // Sets how an own gateway's checkout opens for shoppers
  @MessagePattern({ cmd: 'payments.gatewayConfigs.updateCheckoutMode' })
  updateCheckoutMode(@Payload() dto: UpdatePaymentGatewayCheckoutModeDto): Promise<SuccessResponseDto> {
    this.logger.log(`gatewayConfigs.updateCheckoutMode — id: ${dto.id}, mode: ${dto.checkoutMode}`);
    return this.service.updateCheckoutMode(dto.id, dto.checkoutMode);
  }

  // Has the gateway check an own gateway's stored credentials
  @MessagePattern({ cmd: 'payments.gatewayConfigs.verify' })
  verify(@Payload() dto: GatewayConfigIdDto): Promise<PaymentGatewayConfigVerificationResponseDto> {
    this.logger.log(`gatewayConfigs.verify — id: ${dto.id}`);
    return this.service.verify(dto.id);
  }

  // Returns one gateway the organization can see
  @MessagePattern({ cmd: 'payments.gatewayConfigs.findById' })
  findById(@Payload() dto: GatewayConfigIdDto): Promise<PaymentGatewayConfigDto> {
    this.logger.log(`gatewayConfigs.findById — id: ${dto.id}`);
    return this.service.findById(dto.id);
  }

  // Returns one page of the gateways the organization can see for the data table
  @MessagePattern({ cmd: 'payments.gatewayConfigs.table' })
  table(@Payload() dto: GatewayConfigsTableDto): Promise<PaymentGatewayConfigsPageResponseDto> {
    this.logger.log('gatewayConfigs.table');
    return this.service.table(dto.page);
  }

  // Lists every gateway the organization can use, its own and Vritti's
  @MessagePattern({ cmd: 'payments.gatewayConfigs.list' })
  list(): Promise<PaymentGatewayConfigDto[]> {
    this.logger.log('gatewayConfigs.list');
    return this.service.list();
  }

  // Removes an own gateway no payout account pays out through
  @MessagePattern({ cmd: 'payments.gatewayConfigs.delete' })
  delete(@Payload() dto: GatewayConfigIdDto): Promise<SuccessResponseDto> {
    this.logger.log(`gatewayConfigs.delete — id: ${dto.id}`);
    return this.service.delete(dto.id);
  }
}
