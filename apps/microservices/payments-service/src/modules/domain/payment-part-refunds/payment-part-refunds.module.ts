import { Module } from '@nestjs/common';
import { PaymentPartRefundsDomainRepository } from './repositories/payment-part-refunds.repository';

@Module({
  providers: [PaymentPartRefundsDomainRepository],
  exports: [PaymentPartRefundsDomainRepository],
})
export class PaymentPartRefundsDomainModule {}
