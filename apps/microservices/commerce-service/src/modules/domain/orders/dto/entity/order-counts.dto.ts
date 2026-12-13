import type { OrderCounts } from '../../repositories/orders.repository';

export class OrderCountsDto {
  itemCount: number;
  manualPaymentCount: number;

  // Shapes how many items and recorded payments an order has, one per tab
  static from(row: OrderCounts): OrderCountsDto {
    const dto = new OrderCountsDto();
    dto.itemCount = row.itemCount;
    dto.manualPaymentCount = row.manualPaymentCount;
    return dto;
  }
}
