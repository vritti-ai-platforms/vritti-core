import type { OrderCountsDto } from '@domain/orders/dto/entity/order-counts.dto';

export class OrderTabCountsDto {
  itemCount: number;
  paymentCount: number;
  manualPaymentCount: number;

  // Shapes an order's counts with how many gateway payments its checkout has, one per tab
  static from(counts: OrderCountsDto, paymentCount: number): OrderTabCountsDto {
    const dto = new OrderTabCountsDto();
    dto.itemCount = counts.itemCount;
    dto.paymentCount = paymentCount;
    dto.manualPaymentCount = counts.manualPaymentCount;
    return dto;
  }
}
