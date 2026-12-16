import { CheckoutsDomainService } from '@domain/checkouts/services/checkouts.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import { PAYMENT_SUCCEEDED_EVENT, type PaymentEventDto } from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';
import { workspaceOf } from '@/common/clients/workspace-headers';
import { isDefinitiveRejection } from '../payment-rejection';

export const COMMERCE_CHECKOUT_REFERENCE_TYPE = 'commerce.checkout';

@Injectable()
export class CheckoutPaymentsService {
  private readonly logger = new Logger(CheckoutPaymentsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly checkoutsService: CheckoutsDomainService,
    private readonly payments: PaymentsClientService,
  ) {}

  // Turns a paid checkout into its orders, refunding in full a payment the checkout refuses for good
  async settle(orgId: string, event: PaymentEventDto): Promise<void> {
    if (event.type !== PAYMENT_SUCCEEDED_EVENT) return;
    if (event.payload.reference.type !== COMMERCE_CHECKOUT_REFERENCE_TYPE) return;
    try {
      await this.complete(event);
    } catch (error: unknown) {
      if (!isDefinitiveRejection(error)) throw error;
      this.logger.error(
        `Checkout ${event.payload.reference.id} refused payment ${event.payload.paymentIntentId} (${messageOf(error)}) — refunding it`,
      );
      await this.refund(orgId, event);
    }
  }

  // Completes a paid checkout in the organization's own context while a request waits, leaving any failure to the consumer
  async settleInline(orgId: string, event: PaymentEventDto): Promise<void> {
    if (event.type !== PAYMENT_SUCCEEDED_EVENT) return;
    if (event.payload.reference.type !== COMMERCE_CHECKOUT_REFERENCE_TYPE) return;
    try {
      await this.database.runWithRlsContext(workspaceOf(orgId), () => this.complete(event));
    } catch (error: unknown) {
      this.logger.warn(
        `Checkout ${event.payload.reference.id} not completed inline for payment ${event.payload.paymentIntentId} (${messageOf(error)}) — left to its event`,
      );
    }
  }

  // Records the captured payment on its checkout, which makes one paid order per store
  private async complete(event: PaymentEventDto): Promise<void> {
    const { payload } = event;
    const amountMinor = majorToMinor(payload.amount.value, payload.amount.currency as CurrencyCode).toString();
    this.logger.log(`checkouts.complete — checkout: ${payload.reference.id} intent: ${payload.paymentIntentId}`);
    await this.checkoutsService.complete({
      checkoutId: payload.reference.id,
      paymentIntentId: payload.paymentIntentId,
      amountMinor,
      currency: payload.amount.currency,
      paidAt: payload.paidAt ?? event.createdAt,
    });
  }

  // Refunds a payment its checkout refused, absorbing a refund the gateway refuses for good
  private async refund(orgId: string, event: PaymentEventDto): Promise<void> {
    const { paymentIntentId } = event.payload;
    this.logger.log(`payments.intents.refund — refused checkout payment ${paymentIntentId}`);
    try {
      await this.payments.send('payments.intents.refund', workspaceOf(orgId), { paymentIntentId });
    } catch (error: unknown) {
      if (!isDefinitiveRejection(error)) throw error;
      this.logger.error(`Refund of refused checkout payment ${paymentIntentId} was refused: ${messageOf(error)}`);
    }
  }
}

// Returns an error's message, whatever was thrown
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
