import { AppWebhookDomainModule } from '@domain/app-webhook/app-webhook.module';
import { OrganizationDomainModule } from '@domain/organization/organization.module';
import { Module } from '@nestjs/common';
import { PaymentEventsConsumer } from './services/payment-events.consumer';
import { WebhookDeliveryJobsService } from './services/webhook-delivery-jobs.service';

// Queues payment events for the paying app's webhook and sends the deliveries that are due.
@Module({
  imports: [AppWebhookDomainModule, OrganizationDomainModule],
  providers: [PaymentEventsConsumer, WebhookDeliveryJobsService],
})
export class PaymentEventsModule {}
