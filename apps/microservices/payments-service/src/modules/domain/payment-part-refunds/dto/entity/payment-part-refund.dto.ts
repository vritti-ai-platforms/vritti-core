import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { PaymentPartRefund, PaymentPartRefundStatus } from '@/db/schema';

export class PaymentPartRefundDto {
  id: string;
  paymentIntentId: string;
  referenceId: string;
  amount: CurrencyAmountDto;
  status: PaymentPartRefundStatus;
  providerRefundId: string | null;
  failureMessage: string | null;
  refundedAt: Date | null;

  static from(row: PaymentPartRefund, currency: string): PaymentPartRefundDto {
    const dto = new PaymentPartRefundDto();
    dto.id = row.id;
    dto.paymentIntentId = row.intentId;
    dto.referenceId = row.referenceId;
    dto.amount = CurrencyAmountDto.from(row.amount, currency);
    dto.status = row.status;
    dto.providerRefundId = row.providerRefundId;
    dto.failureMessage = row.failureMessage;
    dto.refundedAt = row.refundedAt;
    return dto;
  }
}
