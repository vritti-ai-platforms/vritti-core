import Decimal from '@vritti/api-sdk/decimal';
import { type Order, type OrderItem, OrderTypeValues, OutboundDeliveryKindValues } from '@/db/schema';
import type { NewOutboundDeliveryInput, NewOutboundDeliveryLine } from './services/outbound-deliveries.service';

// What of an order line is still to go: ordered, less what went and what was cancelled
export function dueQuantityOf(item: Pick<OrderItem, 'quantity' | 'deliveredQuantity' | 'cancelledQuantity'>): number {
  return Decimal.max(
    new Decimal(item.quantity).minus(item.deliveredQuantity).minus(item.cancelledQuantity),
    0,
  ).toNumber();
}

// The delivery lines a shop order's lines still to go make
export function saleOutboundDeliveryLines(items: OrderItem[]): NewOutboundDeliveryLine[] {
  return items.flatMap((item) => {
    const quantity = dueQuantityOf(item);
    return quantity > 0
      ? [{ source: 'order' as const, orderItemId: item.id, name: item.name, code: item.code, quantity }]
      : [];
  });
}

// The delivery a shop order goes out on: to its customer, shipped when it is a delivery order, paused while the order is
// on hold
export function saleOutboundDeliveryInput(order: Order, items: OrderItem[]): NewOutboundDeliveryInput {
  return {
    kind: OutboundDeliveryKindValues.SALE,
    partyId: order.partyId,
    receivingSiteId: null,
    shipped: order.type === OrderTypeValues.DELIVERY,
    shipTo: { name: order.customerName, phone: order.customerPhone, address: order.shipmentAddress },
    onHold: order.onHold,
    holdReason: order.holdReason,
    lines: saleOutboundDeliveryLines(items),
    transferTerms: null,
  };
}
