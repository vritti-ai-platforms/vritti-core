import { Injectable, Logger } from '@nestjs/common';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { OrderDelivery } from '@/db/schema';
import { OrderDeliveryDto } from '../dto/entity/order-delivery.dto';
import { OrderDeliveriesDomainRepository } from '../repositories/order-deliveries.repository';

// The transport document a delivery travels with: its kind as the rule names it, its number and its date
export interface DeliveryTransportDocument {
  name: string;
  number: string;
  date: string;
}

@Injectable()
export class OrderDeliveriesDomainService {
  private readonly logger = new Logger(OrderDeliveriesDomainService.name);

  constructor(private readonly repository: OrderDeliveriesDomainRepository) {}

  // Records what left the store in one hand-over, on the courier booking that carried it if any and with the transport
  // document it travels with if one, at the site the transaction is in
  async create(
    orderId: string,
    logisticsShipmentId: string | null,
    transportDocument: DeliveryTransportDocument | null,
  ): Promise<OrderDelivery> {
    const delivery = await this.repository.createDelivery({
      orderId,
      handedOverAt: new Date(),
      logisticsShipmentId,
      ...(transportDocument && {
        transportDocumentName: transportDocument.name,
        transportDocumentNumber: transportDocument.number,
        transportDocumentDate: transportDocument.date,
      }),
    });
    this.logger.log(`Order ${orderId} handed over as delivery ${delivery.deliveryNumber}`);
    return delivery;
  }

  // Marks a delivery taken back after it left, in the caller's transaction
  async markReversed(delivery: OrderDelivery): Promise<void> {
    await this.repository.update(delivery.id, { reversedAt: new Date() });
    this.logger.log(`Delivery ${delivery.deliveryNumber} taken back`);
  }

  // A delivery of the order, refused when it is another order's or was already taken back
  async findReversibleOrThrow(orderId: string, id: string): Promise<OrderDelivery> {
    const delivery = await this.repository.findById(id);
    if (!delivery || delivery.orderId !== orderId) throw new NotFoundException('Delivery not found.');
    if (delivery.reversedAt !== null) {
      throw new ConflictException({
        label: 'Already Taken Back',
        detail: `Delivery ${delivery.deliveryNumber} was already taken back.`,
      });
    }
    return delivery;
  }

  // Every delivery of an order, first first, with the customer invoice each was billed on
  async findForOrder(orderId: string): Promise<OrderDeliveryDto[]> {
    return (await this.repository.findWithInvoices(orderId)).map(OrderDeliveryDto.from);
  }

  // The delivery a courier booking carried, if one left on it
  findByLogisticsShipmentId(logisticsShipmentId: string): Promise<OrderDelivery | undefined> {
    return this.repository.findByLogisticsShipmentId(logisticsShipmentId);
  }

  // Every delivery of an order, first first
  findByOrderId(orderId: string): Promise<OrderDelivery[]> {
    return this.repository.findByOrderId(orderId);
  }
}
