import type { PaymentPartRefundDto } from '@domain/payment-part-refunds/dto/entity/payment-part-refund.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { IntentWithEvents } from '../intent-with-events';
import { PaymentPartRefundLookupDto } from './dto/request/payment-part-refund.dto';
import { RefundPaymentIntentDto } from './dto/request/refund-payment-intent.dto';
import { RefundPaymentPartDto } from './dto/request/refund-payment-part.dto';
import { PaymentIntentsPartRefundsService } from './services/payment-intents-part-refunds.service';
import { PaymentIntentsRefundsService } from './services/payment-intents-refunds.service';

@Controller()
export class PaymentIntentsRefundsController {
  private readonly logger = new Logger(PaymentIntentsRefundsController.name);

  constructor(
    private readonly service: PaymentIntentsRefundsService,
    private readonly partRefundsService: PaymentIntentsPartRefundsService,
  ) {}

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

  // Refunds part of a received payment for one of the things it paid
  @MessagePattern({ cmd: 'payments.intents.refundPart' })
  async refundPart(@Payload() dto: RefundPaymentPartDto): Promise<PaymentPartRefundDto> {
    this.logger.log(`intents.refundPart — ${dto.paymentIntentId}, for: ${dto.referenceId}, amount: ${dto.amountMinor}`);
    return this.partRefundsService.refund(dto);
  }

  // Asks the gateway where a refund of part of a payment stands
  @MessagePattern({ cmd: 'payments.intents.syncPartRefund' })
  async syncPartRefund(@Payload() dto: PaymentPartRefundLookupDto): Promise<PaymentPartRefundDto | null> {
    this.logger.log(`intents.syncPartRefund — ${dto.paymentIntentId}, for: ${dto.referenceId}`);
    return this.partRefundsService.sync(dto);
  }

  // Returns the refund of part of a payment for one of the things it paid
  @MessagePattern({ cmd: 'payments.intents.findPartRefund' })
  async findPartRefund(@Payload() dto: PaymentPartRefundLookupDto): Promise<PaymentPartRefundDto | null> {
    this.logger.log(`intents.findPartRefund — ${dto.paymentIntentId}, for: ${dto.referenceId}`);
    return this.partRefundsService.findByReference(dto);
  }
}
