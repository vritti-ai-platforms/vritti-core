import { Module } from '@nestjs/common';
import { OrderManualPaymentsDomainRepository } from './repositories/order-manual-payments.repository';
import { OrderManualPaymentsDomainService } from './services/order-manual-payments.service';

@Module({
  providers: [OrderManualPaymentsDomainService, OrderManualPaymentsDomainRepository],
  exports: [OrderManualPaymentsDomainService, OrderManualPaymentsDomainRepository],
})
export class OrderManualPaymentsDomainModule {}
