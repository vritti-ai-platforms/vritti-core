import type { OrderPaymentIntentDto } from '@domain/orders/dto/request/order-payment-intent.dto';
import { OrdersDomainRepository } from '@domain/orders/repositories/orders.repository';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Injectable, Logger } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import {
  type IntentWithEvents,
  type PaymentIntentDto,
  type PaymentIntentStatus,
  PaymentIntentStatusValues,
  type PaymentPartRefundDto,
  type PaymentPartRefundStatus,
  PaymentPartRefundStatusValues,
} from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';
import type { Order } from '@/db/schema';
import { OrderDifferenceRefundsService } from '@/modules/site/outbound-deliveries/goods-issue/services/order-difference-refunds.service';
import { OrderTabCountsDto } from '../../root/dto/entity/order-tab-counts.dto';
import {
  differenceOwed,
  isRefundableStatus,
  OrderPaymentDto,
  type OrderPaymentRefundCheckDto,
} from '../dto/entity/order-payment.dto';

const REFUND_CHECK_MESSAGE: Partial<Record<PaymentIntentStatus, string>> = {
  REFUNDED: 'The gateway has refunded this payment.',
  REFUND_FAILED: 'The gateway could not refund this payment. Retry the refund.',
  REFUND_PENDING: 'The refund is still pending at the gateway.',
};

const DIFFERENCE_CHECK: Record<PaymentPartRefundStatus, { message: string; status: PaymentIntentStatus }> = {
  REFUNDED: { message: 'The gateway has refunded the difference.', status: PaymentIntentStatusValues.REFUNDED },
  FAILED: {
    message: 'The gateway could not refund the difference. Retry the refund.',
    status: PaymentIntentStatusValues.REFUND_FAILED,
  },
  PENDING: {
    message: 'The refund is still pending at the gateway.',
    status: PaymentIntentStatusValues.REFUND_PENDING,
  },
};

const REFUSED_REFUND_DETAIL: Partial<Record<PaymentIntentStatus, string>> = {
  SUCCEEDED: 'This payment is being refunded automatically.',
  REFUND_PENDING: 'A refund of this payment is already with the gateway.',
  REFUNDED: 'This payment has already been refunded.',
};

@Injectable()
export class OrdersPaymentIntentsService {
  private readonly logger = new Logger(OrdersPaymentIntentsService.name);

  constructor(
    private readonly ordersService: OrdersDomainService,
    private readonly ordersRepository: OrdersDomainRepository,
    private readonly payments: PaymentsClientService,
    private readonly differenceRefunds: OrderDifferenceRefundsService,
  ) {}

  // Retries a refund the gateway refused: of a payment of the order's checkout that no order uses, or of what the order
  // came to less on the payment it was paid with
  async refund(dto: OrderPaymentIntentDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    const order = await this.requireOrder(dto.id);
    const intent = await this.requireIntent(order, dto.paymentIntentId, headers);
    if (intent.id === order.paymentIntentId) {
      const owed = differenceOwed(order, await this.differenceRefunds.find(order, intent.id));
      if (owed !== null) return this.refundDifference(order, intent.id, owed);
      throw new ConflictException({
        label: 'Payment Used By Order',
        detail: 'This order was paid with this payment. Cancel the order to refund it.',
      });
    }
    if (!isRefundableStatus(intent.status)) {
      throw new ConflictException({
        label: 'Not Refundable',
        detail: REFUSED_REFUND_DETAIL[intent.status] ?? 'Only a payment whose refund failed can be refunded again.',
      });
    }
    await this.payments.send('payments.intents.refund', headers, { paymentIntentId: intent.id });
    this.logger.log(`Refunded payment ${intent.id} of order ${order.orderNumber}`);
    return { success: true, message: 'Refund retried.' };
  }

  // Asks the gateway where a pending refund stands and answers what it recorded: refunded, failed or still pending
  async checkRefund(dto: OrderPaymentIntentDto, headers: NatsHeaders): Promise<OrderPaymentRefundCheckDto> {
    const order = await this.requireOrder(dto.id);
    const intent = await this.requireIntent(order, dto.paymentIntentId, headers);
    if (intent.id === order.paymentIntentId) {
      const difference = await this.differenceRefunds.check(order, intent.id);
      if (difference) return { success: true, ...DIFFERENCE_CHECK[difference.status] };
    }
    if (intent.status !== PaymentIntentStatusValues.REFUND_PENDING) {
      throw new ConflictException({
        label: 'Nothing To Check',
        detail: 'Only a refund that is still pending can be checked.',
      });
    }
    const { intent: checked } = await this.payments.send<IntentWithEvents>('payments.intents.syncRefund', headers, {
      paymentIntentId: intent.id,
    });
    this.logger.log(`Refund of payment ${intent.id} (order ${order.orderNumber}) is ${checked.status}`);
    return {
      success: true,
      message: REFUND_CHECK_MESSAGE[checked.status] ?? 'The refund was checked.',
      status: checked.status,
    };
  }

  // Lists the payments of the order's checkout, each marked whether the order uses it and whether staff may refund it
  async list(id: string, headers: NatsHeaders): Promise<OrderPaymentDto[]> {
    const order = await this.requireOrder(id);
    const [intents, difference] = await Promise.all([this.orderIntents(order, headers), this.findDifference(order)]);
    return intents.map((intent) => OrderPaymentDto.from(intent, order, difference));
  }

  // Counts an order's items, recorded payments and its checkout's gateway payments, one per tab
  async findCounts(id: string, headers: NatsHeaders): Promise<OrderTabCountsDto> {
    const [counts, order] = await Promise.all([this.ordersService.findCounts(id), this.requireOrder(id)]);
    const intents = await this.orderIntents(order, headers);
    return OrderTabCountsDto.from(counts, intents.length);
  }

  // Asks again for the refund of what the order came to less
  private async refundDifference(order: Order, paymentIntentId: string, amount: bigint): Promise<SuccessResponseDto> {
    const refund = await this.differenceRefunds.refund(order, paymentIntentId, amount);
    if (refund.status === PaymentPartRefundStatusValues.FAILED) {
      throw new ConflictException({
        label: 'Refund Refused',
        detail: refund.failureMessage ?? 'The gateway refused the refund.',
      });
    }
    return { success: true, message: 'Refund retried.' };
  }

  // Returns the refund of what the order came to less on the payment it was paid with, null when it has none
  private async findDifference(order: Order): Promise<PaymentPartRefundDto | null> {
    return order.paymentIntentId === null ? null : this.differenceRefunds.find(order, order.paymentIntentId);
  }

  // Returns the order, refused when the site in context holds no such order
  private async requireOrder(id: string): Promise<Order> {
    const order = await this.ordersRepository.findById(id);
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  // Returns one payment of the order's checkout, refused when the order has no such payment
  private async requireIntent(order: Order, paymentIntentId: string, headers: NatsHeaders): Promise<PaymentIntentDto> {
    const intent = (await this.orderIntents(order, headers)).find((candidate) => candidate.id === paymentIntentId);
    if (!intent) throw new NotFoundException('Payment not found for this order.');
    return intent;
  }

  // Returns the order's checkout's payments, or the one payment of an order paid without a checkout
  private async orderIntents(order: Order, headers: NatsHeaders): Promise<PaymentIntentDto[]> {
    if (order.checkoutId) {
      return this.payments.send<PaymentIntentDto[]>('payments.intents.listByTarget', headers, {
        targetId: order.checkoutId,
      });
    }
    if (order.paymentIntentId) {
      return [
        await this.payments.send<PaymentIntentDto>('payments.intents.get', headers, {
          paymentIntentId: order.paymentIntentId,
        }),
      ];
    }
    return [];
  }
}
