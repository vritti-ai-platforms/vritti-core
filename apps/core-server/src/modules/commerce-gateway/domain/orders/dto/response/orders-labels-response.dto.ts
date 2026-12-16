import type { OrderShipmentLabelResponseDto } from './order-shipment-tracking-response.dto';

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
export type OrderLabelsResponseDto =
  | (OrderLabelsBase & {
      status: typeof OrderLabelsStatusValues.READY;
      shipmentId: string;
      labels: OrderShipmentLabelResponseDto[];
    })
  | (OrderLabelsBase & {
      status:
        | typeof OrderLabelsStatusValues.UNBOOKED
        | typeof OrderLabelsStatusValues.UNREADABLE
        | typeof OrderLabelsStatusValues.THROTTLED;
    });

export interface OrdersLabelsResponseDto {
  orders: OrderLabelsResponseDto[];
}
