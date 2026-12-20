import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import Decimal from '@vritti/api-sdk/decimal';
import { InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import { type OutboundDelivery, OutboundDeliveryKindValues } from '@/db/schema';
import { InternalShipmentsService } from '@/modules/site/internal-supply/services/internal-shipments.service';
import { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import { TransportDocumentsService } from '@/modules/site/internal-supply/services/transport-documents.service';
import { ShopBillingService } from './shop-billing.service';

// What a delivery leaving the site records once its stock is out of stock: the courier booking and transport document
// it left with, each line cut down to what went, and then by what it carries — a sale is billed to its customer and its
// order told what went, the rest cancelled; stock to another of our sites goes into transit there on an inbound delivery,
// billed when an invoice follows, and what stayed behind goes on the next delivery
@Injectable()
export class OutboundDeliveryGoodsIssueService {
  constructor(
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly ordersService: OrdersDomainService,
    private readonly shopBillingService: ShopBillingService,
    private readonly internalShipmentsService: InternalShipmentsService,
    private readonly internalSupplyService: InternalSupplyService,
    private readonly transportDocumentsService: TransportDocumentsService,
  ) {}

  // Records a delivery's goods issue, on the courier booking that carried it if any, in the caller's transaction; a
  // delivery to another of our sites leaves only with the transport document its rule asks for
  async record(delivery: OutboundDelivery, logisticsShipmentId: string | null, siteAddress: Address): Promise<void> {
    const transportDocument = await this.transportDocumentsService.assertCarried(delivery);
    await this.deliveriesService.recordGoodsIssue(delivery, logisticsShipmentId, transportDocument);
    const shortfalls = await this.deliveriesService.closeShort(delivery);
    const left = await this.deliveriesService.findRowOrThrow(delivery.id);

    if (delivery.kind === OutboundDeliveryKindValues.SALE) {
      const [orderId] = await this.deliveriesService.findOrderIds(delivery.id);
      if (!orderId) throw new InternalServerErrorException(`${delivery.deliveryNumber} carries no order.`);
      const order = await this.ordersService.findRowOrThrow(orderId);
      await this.shopBillingService.bill(order, left, siteAddress);
      await this.ordersService.applyGoodsIssue(order.id, shippedByOrderItem(shortfalls), {
        cancelRest: true,
        handedToCustomer: delivery.shipmentStatus === null,
      });
      return;
    }

    await this.internalShipmentsService.ship(left);
    if (delivery.kind === OutboundDeliveryKindValues.INTERCOMPANY) {
      await this.internalSupplyService.recordIntercompanyGoodsIssue(left, shortfalls);
    }
    await this.internalSupplyService.deliverRest(left, shortfalls);
  }

  // Records that the customer has a sale's delivery, once its courier delivers it
  async recordDelivered(delivery: OutboundDelivery): Promise<void> {
    if (delivery.kind !== OutboundDeliveryKindValues.SALE) return;
    for (const orderId of await this.deliveriesService.findOrderIds(delivery.id)) {
      await this.ordersService.markDelivered(orderId);
    }
  }
}

// What each order line took, by order line
function shippedByOrderItem(
  shortfalls: { item: { orderItemId: string | null }; shipped: number }[],
): Map<string, number> {
  const shipped = new Map<string, number>();
  for (const { item, shipped: quantity } of shortfalls) {
    if (item.orderItemId === null) continue;
    shipped.set(item.orderItemId, new Decimal(shipped.get(item.orderItemId) ?? 0).plus(quantity).toNumber());
  }
  return shipped;
}
