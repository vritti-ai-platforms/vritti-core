import { type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import {
  type PaymentIntentDto,
  type PaymentIntentStatus,
  PaymentIntentStatusValues,
  type PaymentMoney,
} from '@/common/clients/payments.types';
import type { Order } from '@/db/schema';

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
  createdAt: string;

  // Shapes one payment of the order's checkout as the order's payments tab shows it
  static from(intent: PaymentIntentDto, order: Pick<Order, 'paymentIntentId' | 'totalAmount'>): OrderPaymentDto {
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
    dto.refundable = !usedForOrder && isRefundableStatus(intent.status);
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
