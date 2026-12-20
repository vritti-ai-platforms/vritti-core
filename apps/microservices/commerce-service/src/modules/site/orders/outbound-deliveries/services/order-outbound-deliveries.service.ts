import { OrdersDomainService } from '@domain/orders/services/orders.service';
import type { OutboundDeliveryMaterialReturnDto } from '@domain/outbound-deliveries/dto/request/outbound-delivery-material-return.dto';
import {
  dueQuantityOf,
  saleOutboundDeliveryInput,
  saleOutboundDeliveryLines,
} from '@domain/outbound-deliveries/sale-outbound-delivery';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  type DeliveryShipmentStatus,
  OPEN_OUTBOUND_DELIVERY_STATUSES,
  OrderTypeValues,
  type OutboundDelivery,
  OutboundDeliveryStatusValues,
} from '@/db/schema';
import { OutboundDeliveriesStockService } from '@/modules/site/outbound-deliveries/packing/services/outbound-deliveries-stock.service';

// Keeps a shop order's delivery in step with the order: what its lines still have to send waits on one delivery,
// opened once the order has something to send, following its lines while it waits, paused with the order's hold and
// called off when the order is cancelled
@Injectable()
export class OrderOutboundDeliveriesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly ordersService: OrdersDomainService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly stockService: OutboundDeliveriesStockService,
  ) {}

  // Brings the order's waiting delivery to what its lines still have to send, in the caller's transaction: opens one
  // when there is none and something is to go, follows changed and new lines, and cancels it when nothing is left. A
  // delivery being packed is left alone — the order's lines are fixed by then
  async sync(orderId: string): Promise<void> {
    const order = await this.ordersService.findRowOrThrow(orderId);
    if (order.type === OrderTypeValues.B2B) return;
    const items = await this.ordersService.findItemRows(order.id);
    const open = (await this.deliveriesService.findRowsForOrder(order.id)).filter((delivery) =>
      OPEN_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status),
    );
    const waiting = open.find((delivery) => delivery.status === OutboundDeliveryStatusValues.WAITING);
    if (open.length > 0 && !waiting) return;
    if (!waiting) {
      if (saleOutboundDeliveryLines(items).length > 0)
        await this.deliveriesService.create(saleOutboundDeliveryInput(order, items));
      return;
    }
    const carried = await this.deliveriesService.findItemRows(waiting.id);
    const quantities = new Map(
      carried.map((line) => {
        const item = items.find((orderLine) => orderLine.id === line.orderItemId);
        return [line.id, item ? dueQuantityOf(item) : 0] as const;
      }),
    );
    const stillCarries = await this.deliveriesService.followQuantities(waiting, quantities);
    const missing = saleOutboundDeliveryLines(
      items.filter((item) => !carried.some((line) => line.orderItemId === item.id)),
    );
    if (missing.length === 0) return;
    if (stillCarries) await this.deliveriesService.addLines(waiting, missing);
    else await this.deliveriesService.create(saleOutboundDeliveryInput(order, items));
  }

  // Takes one line of the order off its waiting delivery before the line itself goes, in the caller's transaction
  async removeLine(orderId: string, orderItemId: string): Promise<void> {
    const waiting = (await this.deliveriesService.findRowsForOrder(orderId)).find(
      (delivery) => delivery.status === OutboundDeliveryStatusValues.WAITING,
    );
    if (!waiting) return;
    const line = (await this.deliveriesService.findItemRows(waiting.id)).find((row) => row.orderItemId === orderItemId);
    if (line) await this.deliveriesService.followQuantities(waiting, new Map([[line.id, 0]]));
  }

  // Calls off every delivery of the order that has not left, in the caller's transaction, its packaging going where
  // each return names
  async cancelOpen(
    orderId: string,
    materialReturns: OutboundDeliveryMaterialReturnDto[],
    leCurrencyCode: string,
  ): Promise<void> {
    for (const delivery of await this.openDeliveries(orderId)) {
      await this.stockService.cancel(delivery, materialReturns, leCurrencyCode);
    }
  }

  // Pauses or resumes the order's deliveries that have not left, with the order
  async setHold(orderId: string, hold: { onHold: true; reason: string } | { onHold: false }): Promise<void> {
    for (const delivery of await this.openDeliveries(orderId)) await this.deliveriesService.setHold(delivery, hold);
  }

  // Runs work on the order and brings its delivery in step with what it did, in one transaction
  withSync<T>(orderId: string, work: () => Promise<T>): Promise<T> {
    return this.database.runInTransaction(async () => {
      const result = await work();
      await this.sync(orderId);
      return result;
    });
  }

  // The shipment status of the latest delivery the order went or goes out on; null when it has none or nobody ships it
  async findLatestShipmentStatus(orderId: string): Promise<DeliveryShipmentStatus | null> {
    const latest = (await this.deliveriesService.findRowsForOrder(orderId)).at(-1);
    return latest ? latest.shipmentStatus : null;
  }

  private async openDeliveries(orderId: string): Promise<OutboundDelivery[]> {
    return (await this.deliveriesService.findRowsForOrder(orderId)).filter((delivery) =>
      OPEN_OUTBOUND_DELIVERY_STATUSES.includes(delivery.status),
    );
  }
}
