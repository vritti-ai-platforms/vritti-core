import { CurrencyAmountDto, type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import {
  type PaymentIntentDto,
  type PaymentIntentStatus,
  PaymentIntentStatusValues,
  type PaymentMoney,
  type PaymentPartRefundDto,
  type PaymentPartRefundStatus,
  PaymentPartRefundStatusValues,
} from '@/common/clients/payments.types';
import type { Order } from '@/db/schema';

// The refund of what the order came to less than was paid, still owed until the gateway takes it
export interface OrderDifferenceRefund {
  amount: PaymentMoney;
  status: PaymentPartRefundStatus;
  failureMessage: string | null;
  refundedAt: string | null;
}

export class OrderPaymentDto {
  id: string;
  gatewayCode: string;
  method: string | null;
  amount: PaymentMoney;
  status: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  succeededAt: string | null;
  refundedAt: string | null;
  refundReference: string | null;
  refundFailureMessage: string | null;
  usedForOrder: boolean;
  refundable: boolean;
  coversOtherOrders: boolean;
  differenceRefund: OrderDifferenceRefund | null;
  createdAt: string;

  // Shapes one payment of the order's checkout as the order's payments tab shows it
  static from(
    intent: PaymentIntentDto,
    order: Pick<Order, 'paymentIntentId' | 'totalAmount' | 'refundDueAmount' | 'currencyCode'>,
    difference: PaymentPartRefundDto | null,
  ): OrderPaymentDto {
    const dto = new OrderPaymentDto();
    const usedForOrder = intent.id === order.paymentIntentId;
    dto.id = intent.id;
    dto.gatewayCode = intent.gatewayCode;
    dto.method = intent.method;
    dto.amount = intent.amount;
    dto.status = intent.status;
    dto.providerOrderId = intent.providerOrderId;
    dto.providerPaymentId = intent.providerPaymentId;
    dto.succeededAt = intent.succeededAt;
    dto.refundedAt = intent.refundedAt ?? null;
    dto.refundReference = intent.refundReference ?? null;
    dto.refundFailureMessage = intent.refundFailureMessage ?? null;
    dto.usedForOrder = usedForOrder;
    dto.differenceRefund = usedForOrder ? differenceRefundOf(order, difference) : null;
    dto.refundable = usedForOrder ? differenceOwed(order, difference) !== null : isRefundableStatus(intent.status);
    dto.coversOtherOrders = paysMoreThan(intent, order.totalAmount);
    dto.createdAt = intent.createdAt;
    return dto;
  }
}

export class OrderPaymentRefundCheckDto {
  success: boolean;
  message: string;
  status: string;
}

// Returns what an order is still owed of what it came to less, null when nothing is or its refund is with the gateway
export function differenceOwed(
  order: Pick<Order, 'refundDueAmount'>,
  difference: PaymentPartRefundDto | null,
): bigint | null {
  if (difference) {
    return difference.status === PaymentPartRefundStatusValues.FAILED
      ? majorToMinor(difference.amount.value, difference.amount.currency as CurrencyCode)
      : null;
  }
  return order.refundDueAmount > 0n ? order.refundDueAmount : null;
}

// The refund of an order's difference as its payment shows it; one owed that never reached the gateway reads as failed
function differenceRefundOf(
  order: Pick<Order, 'refundDueAmount' | 'currencyCode'>,
  difference: PaymentPartRefundDto | null,
): OrderDifferenceRefund | null {
  if (difference) {
    const { amount, status, failureMessage, refundedAt } = difference;
    return { amount, status, failureMessage, refundedAt };
  }
  if (order.refundDueAmount <= 0n) return null;
  return {
    amount: CurrencyAmountDto.from(order.refundDueAmount, order.currencyCode),
    status: PaymentPartRefundStatusValues.FAILED,
    failureMessage: 'The refund could not be asked for. Retry it.',
    refundedAt: null,
  };
}

// Returns true for a refund the gateway refused, the one refund staff retry by hand
export function isRefundableStatus(status: PaymentIntentStatus): boolean {
  return status === PaymentIntentStatusValues.REFUND_FAILED;
}

// Returns true when the payment is for more than the order's total, false when the amounts cannot be compared
function paysMoreThan(intent: PaymentIntentDto, totalAmount: bigint): boolean {
  try {
    return majorToMinor(intent.amount.value, intent.amount.currency as CurrencyCode) > totalAmount;
  } catch {
    return false;
  }
}
