import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Injectable, Logger } from '@nestjs/common';
import { type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import { type PaymentPartRefundDto, PaymentPartRefundStatusValues } from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';
import { workspaceOf } from '@/common/clients/workspace-headers';
import { type Order, OutboundDeliveryKindValues } from '@/db/schema';

// Gives back through the gateway what a paid order came to less once its goods were weighed. Asked only after the goods
// issue is saved, so a refund never goes out for a delivery that did not leave
@Injectable()
export class OrderDifferenceRefundsService {
  private readonly logger = new Logger(OrderDifferenceRefundsService.name);

  constructor(
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly ordersService: OrdersDomainService,
    private readonly payments: PaymentsClientService,
  ) {}

  // Refunds what the order of a delivery that just left is owed. A refund that can't be asked for is left owed on the
  // order for staff to retry: the goods have gone either way
  async refundOwed(deliveryId: string): Promise<void> {
    const delivery = await this.deliveriesService.findRowOrThrow(deliveryId);
    if (delivery.kind !== OutboundDeliveryKindValues.SALE) return;
    for (const orderId of await this.deliveriesService.findOrderIds(delivery.id)) {
      const order = await this.ordersService.findRowOrThrow(orderId);
      if (order.paymentIntentId === null || order.refundDueAmount <= 0n) continue;
      try {
        await this.refund(order, order.paymentIntentId, order.refundDueAmount);
      } catch (error: unknown) {
        this.logger.error(
          `Refund of ${order.refundDueAmount} on ${order.orderNumber} was not asked for: ${error instanceof Error ? error.message : String(error)}`,
        );
        await this.ordersService.recordPartRefund(order.id, { amount: order.refundDueAmount, refused: true });
      }
    }
  }

  // Asks for the refund of an order's difference and keeps on the order where it stands. A repeat follows the refund
  // already asked for, and one the gateway failed is asked again
  async refund(order: Order, paymentIntentId: string, amount: bigint): Promise<PaymentPartRefundDto> {
    const refund = await this.payments.send<PaymentPartRefundDto>(
      'payments.intents.refundPart',
      workspaceOf(order.organizationId),
      { paymentIntentId, referenceId: order.id, amountMinor: amount.toString() },
    );
    await this.record(order, refund);
    return refund;
  }

  // Returns the refund of an order's difference, null when none was asked for
  find(order: Order, paymentIntentId: string): Promise<PaymentPartRefundDto | null> {
    return this.payments.send<PaymentPartRefundDto | null>(
      'payments.intents.findPartRefund',
      workspaceOf(order.organizationId),
      { paymentIntentId, referenceId: order.id },
    );
  }

  // Asks the gateway where the refund of an order's difference stands, null when none was asked for
  async check(order: Order, paymentIntentId: string): Promise<PaymentPartRefundDto | null> {
    const refund = await this.payments.send<PaymentPartRefundDto | null>(
      'payments.intents.syncPartRefund',
      workspaceOf(order.organizationId),
      { paymentIntentId, referenceId: order.id },
    );
    if (refund) await this.record(order, refund);
    return refund;
  }

  // Keeps where a refund stands on its order
  private async record(order: Order, refund: PaymentPartRefundDto): Promise<void> {
    await this.ordersService.recordPartRefund(order.id, {
      amount: majorToMinor(refund.amount.value, refund.amount.currency as CurrencyCode),
      refused: refund.status === PaymentPartRefundStatusValues.FAILED,
    });
  }
}
