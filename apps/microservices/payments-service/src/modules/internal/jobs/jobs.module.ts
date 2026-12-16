import { PaymentIntentsDomainModule } from '@domain/payment-intents/payment-intents.module';
import { Module } from '@nestjs/common';
import { OrgPaymentIntentsModule } from '@/modules/organization/payment-intents/payment-intents.module';
import { PaymentJobsService } from './services/payment-jobs.service';

@Module({
  imports: [PaymentIntentsDomainModule, OrgPaymentIntentsModule],
  providers: [PaymentJobsService],
})
export class InternalJobsModule {}
