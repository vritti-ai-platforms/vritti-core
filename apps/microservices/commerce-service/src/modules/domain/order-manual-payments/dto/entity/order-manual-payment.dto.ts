import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { OrderManualPayment, OrderPaymentMethod } from '@/db/schema';

export class OrderManualPaymentDto {
  id: string;
  amount: CurrencyAmountDto;
  method: OrderPaymentMethod;
  reference: string | null;
  paidAt: string;
  notes: string | null;
  createdAt: string;

  // Shapes one payment staff recorded against an order
  static from(entity: OrderManualPayment): OrderManualPaymentDto {
    const dto = new OrderManualPaymentDto();
    dto.id = entity.id;
    dto.amount = CurrencyAmountDto.from(entity.amount, entity.currencyCode);
    dto.method = entity.method;
    dto.reference = entity.reference;
    dto.paidAt = entity.paidAt.toISOString();
    dto.notes = entity.notes;
    dto.createdAt = entity.createdAt.toISOString();
    return dto;
  }
}
