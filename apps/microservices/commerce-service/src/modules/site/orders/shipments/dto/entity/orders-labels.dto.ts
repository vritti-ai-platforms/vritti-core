import type { OrderShipmentLabelDto } from './order-shipment-labels.dto';

// Whether an order's labels could be had from its courier, and why not
export const OrderLabelsStatusValues = {
  READY: 'READY',
  UNBOOKED: 'UNBOOKED',
  UNREADABLE: 'UNREADABLE',
  THROTTLED: 'THROTTLED',
} as const;

interface OrderLabelsBase {
  orderId: string;
  orderNumber: string;
}

// One order's labels: every package's label link of its booked shipment, or why there are none
export type OrderLabelsDto =
  | (OrderLabelsBase & {
      status: typeof OrderLabelsStatusValues.READY;
      shipmentId: string;
      labels: OrderShipmentLabelDto[];
    })
  | (OrderLabelsBase & {
      status:
        | typeof OrderLabelsStatusValues.UNBOOKED
        | typeof OrderLabelsStatusValues.UNREADABLE
        | typeof OrderLabelsStatusValues.THROTTLED;
    });

export class OrdersLabelsDto {
  orders: OrderLabelsDto[];

  // Returns each order's labels, in the order the orders were asked for
  static from(orders: OrderLabelsDto[]): OrdersLabelsDto {
    const dto = new OrdersLabelsDto();
    dto.orders = orders;
    return dto;
  }
}
