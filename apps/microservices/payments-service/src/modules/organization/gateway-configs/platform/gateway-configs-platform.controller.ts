import type { PaymentGatewayConfigDto } from '@domain/gateway-configs/dto/entity/payment-gateway-config.dto';
import { CreatePlatformPaymentGatewayConfigDto } from '@domain/gateway-configs/dto/request/create-platform-payment-gateway-config.dto';
import { GatewayConfigIdDto } from '@domain/gateway-configs/dto/request/gateway-config-id.dto';
import { GatewayConfigsTableDto } from '@domain/gateway-configs/dto/request/gateway-configs-table.dto';
import { UpdatePlatformPaymentGatewayConfigDto } from '@domain/gateway-configs/dto/request/update-platform-payment-gateway-config.dto';
import type { PaymentGatewayConfigVerificationResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-config-verification-response.dto';
import type { PaymentGatewayConfigsPageResponseDto } from '@domain/gateway-configs/dto/response/payment-gateway-configs-page-response.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { GatewayConfigsPlatformService } from './services/gateway-configs-platform.service';

@Controller()
export class GatewayConfigsPlatformController {
  private readonly logger = new Logger(GatewayConfigsPlatformController.name);

  constructor(private readonly service: GatewayConfigsPlatformService) {}

  // Sets up one of Vritti's gateways on this deployment once the gateway accepts its keys
  @MessagePattern({ cmd: 'payments.gatewayConfigs.platform.create' })
  create(@Payload() dto: CreatePlatformPaymentGatewayConfigDto): Promise<CreateResponseDto<PaymentGatewayConfigDto>> {
    this.logger.log(`gatewayConfigs.platform.create — gateway: ${dto.gatewayCode}`);
    return this.service.create(dto);
  }

  // Changes a platform row's credentials, webhook secret, accounts, logos, checkout mode or fee
  @MessagePattern({ cmd: 'payments.gatewayConfigs.platform.update' })
  update(@Payload() dto: UpdatePlatformPaymentGatewayConfigDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    this.logger.log(`gatewayConfigs.platform.update — id: ${id}`);
    return this.service.update(id, data);
  }

  // Has the gateway check a platform row's stored credentials
  @MessagePattern({ cmd: 'payments.gatewayConfigs.platform.verify' })
  verify(@Payload() dto: GatewayConfigIdDto): Promise<PaymentGatewayConfigVerificationResponseDto> {
    this.logger.log(`gatewayConfigs.platform.verify — id: ${dto.id}`);
    return this.service.verify(dto.id);
  }

  // Returns one page of Vritti's gateways for the data table
  @MessagePattern({ cmd: 'payments.gatewayConfigs.platform.table' })
  table(@Payload() dto: GatewayConfigsTableDto): Promise<PaymentGatewayConfigsPageResponseDto> {
    this.logger.log('gatewayConfigs.platform.table');
    return this.service.table(dto.page);
  }

  // Lists Vritti's gateways on the deployment
  @MessagePattern({ cmd: 'payments.gatewayConfigs.platform.list' })
  list(): Promise<PaymentGatewayConfigDto[]> {
    this.logger.log('gatewayConfigs.platform.list');
    return this.service.list();
  }

  // Removes a platform row no organization's payout account pays out through
  @MessagePattern({ cmd: 'payments.gatewayConfigs.platform.delete' })
  delete(@Payload() dto: GatewayConfigIdDto): Promise<SuccessResponseDto> {
    this.logger.log(`gatewayConfigs.platform.delete — id: ${dto.id}`);
    return this.service.delete(dto.id);
  }
}
