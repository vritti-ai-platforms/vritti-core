import { FindWebhookCheckDto } from '@domain/gateway-configs/dto/request/find-webhook-check.dto';
import { StartWebhookCheckDto } from '@domain/gateway-configs/dto/request/start-webhook-check.dto';
import type { WebhookCheckStatusResponseDto } from '@domain/gateway-configs/dto/response/webhook-check-status-response.dto';
import type { PaymentIntentDto } from '@domain/payment-intents/dto/entity/payment-intent.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { GatewayConfigsWebhookCheckService } from './services/gateway-configs-webhook-check.service';

@Controller()
export class GatewayConfigsWebhookCheckController {
  private readonly logger = new Logger(GatewayConfigsWebhookCheckController.name);

  constructor(private readonly service: GatewayConfigsWebhookCheckService) {}

  // Opens the ₹10 verification payment that makes the gateway send its first signed webhook
  @MessagePattern({ cmd: 'payments.gatewayConfigs.startWebhookCheck' })
  startWebhookCheck(@Payload() dto: StartWebhookCheckDto): Promise<PaymentIntentDto> {
    this.logger.log(`gatewayConfigs.startWebhookCheck — id: ${dto.id}`);
    return this.service.startWebhookCheck(dto);
  }

  // Returns where a verification payment stands
  @MessagePattern({ cmd: 'payments.gatewayConfigs.findWebhookCheck' })
  findWebhookCheck(@Payload() dto: FindWebhookCheckDto): Promise<WebhookCheckStatusResponseDto> {
    this.logger.log(`gatewayConfigs.findWebhookCheck — id: ${dto.id}, intent: ${dto.paymentIntentId}`);
    return this.service.findWebhookCheck(dto);
  }
}
