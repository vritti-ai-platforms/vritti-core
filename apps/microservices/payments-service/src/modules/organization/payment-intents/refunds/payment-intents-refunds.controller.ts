import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { IntentWithEvents } from '../intent-with-events';
import { RefundPaymentIntentDto } from './dto/request/refund-payment-intent.dto';
import { PaymentIntentsRefundsService } from './services/payment-intents-refunds.service';

@Controller()
export class PaymentIntentsRefundsController {
  private readonly logger = new Logger(PaymentIntentsRefundsController.name);

  constructor(private readonly service: PaymentIntentsRefundsService) {}

  @MessagePattern({ cmd: 'payments.intents.refund' })
  async refund(@Payload() dto: RefundPaymentIntentDto): Promise<{ providerRefundId: string; status: string }> {
    this.logger.log(`intents.refund — ${dto.paymentIntentId}`);
    return this.service.refund(dto);
  }

  // Asks the gateway where a pending refund stands and applies the answer, as its webhook would
  @MessagePattern({ cmd: 'payments.intents.syncRefund' })
  async syncRefund(@Payload() dto: RefundPaymentIntentDto): Promise<IntentWithEvents> {
    this.logger.log(`intents.syncRefund — ${dto.paymentIntentId}`);
    return this.service.syncRefund(dto);
  }
}
