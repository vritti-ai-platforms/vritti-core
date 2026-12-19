import { OrderAllocationsDomainService } from '@domain/order-allocations/services/order-allocations.service';
import { OrderDeliveriesDomainService } from '@domain/order-deliveries/services/order-deliveries.service';
import { OrderPackagesDomainService } from '@domain/order-packages/services/order-packages.service';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { Injectable } from '@nestjs/common';
import type { Address } from '@vritti/api-sdk/address';
import { type OrderDelivery, OrderTypeValues } from '@/db/schema';
import { InternalShipmentsService } from '@/modules/site/internal-supply/services/internal-shipments.service';
import { TransportDocumentsService } from '@/modules/site/internal-supply/services/transport-documents.service';
import { ShopBillingService } from './shop-billing.service';

export interface OrderHandOver {
  delivery: OrderDelivery;
  // A B2B order with something left to ship opens again for its next delivery
  reopened: boolean;
}

// What an order leaving the store records once its stock is out of stock: the delivery it left as, billed to the customer
// for a shop order, and for a B2B order the stock and packages that delivery took — on its way to the other site, billed
// when an invoice follows — opening the order again for what is left
@Injectable()
export class OrderHandOversService {
  constructor(
    private readonly ordersService: OrdersDomainService,
    private readonly deliveriesService: OrderDeliveriesDomainService,
    private readonly packagesService: OrderPackagesDomainService,
    private readonly allocationsService: OrderAllocationsDomainService,
    private readonly internalShipmentsService: InternalShipmentsService,
    private readonly shopBillingService: ShopBillingService,
    private readonly transportDocumentsService: TransportDocumentsService,
  ) {}

  // Records an order's hand-over as a delivery, on the courier booking that carried it if any, in the caller's
  // transaction; a B2B order leaves only with the transport document its rule asks for, which the delivery keeps. A shop
  // order is billed under its legal entity's registration for the site's region, and a B2B order with something left
  // sets aside what stock there is for its next delivery at once
  async record(orderId: string, logisticsShipmentId: string | null, siteAddress: Address): Promise<OrderHandOver> {
    const order = await this.ordersService.findRowOrThrow(orderId);
    const transportDocument = await this.transportDocumentsService.assertCarried(order);
    const delivery = await this.deliveriesService.create(order.id, logisticsShipmentId, transportDocument);
    if (order.type !== OrderTypeValues.B2B) {
      await this.shopBillingService.bill(order, delivery, siteAddress);
      return { delivery, reopened: false };
    }
    await this.packagesService.tagDelivery(order.id, delivery.id);
    const reopened = await this.ordersService.closeB2bDelivery(order, delivery.id);
    await this.internalShipmentsService.ship(order, delivery);
    if (reopened) await this.allocationsService.allocate(order.id);
    return { delivery, reopened };
  }

  // Whether a courier's report is for a delivery that already left, which speaks no more for its order
  async isLeftDelivery(logisticsShipmentId: string): Promise<boolean> {
    return (await this.deliveriesService.findByLogisticsShipmentId(logisticsShipmentId)) !== undefined;
  }
}
