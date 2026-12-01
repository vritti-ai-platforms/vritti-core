import { Injectable, Logger } from '@nestjs/common';
import { Consume, type MessageEnvelope } from '@vritti/api-sdk/jetstream';
import { ScopedNatsClientService } from '@/services/scoped-nats-client.service';

// What logistics-service publishes when a courier reports a parcel somewhere new
interface ShipmentStatusChanged {
  shipmentId: string;
  reference: { type: string; id: string };
  targetId: string | null;
  siteId: string | null;
  status: string;
  occurredAt: string;
}

// The reference type an order's shipments are filed under at logistics
const ORDER_REFERENCE_TYPE = 'order';

// The shipment status of a booking that was called off
const SHIPMENT_CANCELLED = 'CANCELLED';

// Passes what a courier reports about a parcel on to the order it carries. Logistics and commerce never speak to
// each other, so core stands between them here as it does when the parcel is booked. A failure is thrown, and the
// stream delivers the message again
@Injectable()
export class ShipmentStatusConsumer {
  private readonly logger = new Logger(ShipmentStatusConsumer.name);

  constructor(private readonly nats: ScopedNatsClientService) {}

  @Consume({ service: 'logistics', entity: 'shipment', action: 'status-changed' })
  async statusChanged(message: MessageEnvelope<ShipmentStatusChanged>): Promise<void> {
    const { shipmentId, reference, targetId, siteId, status } = message.data;
    // A shipment that carries something other than an order is not commerce's to hear about
    if (reference.type !== ORDER_REFERENCE_TYPE || !targetId || !siteId) return;
    const scope = { orgId: message.orgId, siteId };

    // Only the order's current booking speaks for it. An order whose pickup was cancelled and booked again holds an
    // older shipment too, and a late update for that parcel must not move the order
    const shipments = await this.nats.send<{ id: string; status: string }[]>(
      scope,
      'logistics',
      'logistics.shipments.listByTarget',
      { targetId },
    );
    const current = shipments.find((shipment) => shipment.status !== SHIPMENT_CANCELLED);
    if (current?.id !== shipmentId) {
      this.logger.warn(`Shipment ${shipmentId} ${status} is not order ${reference.id}'s current booking — left alone`);
      return;
    }

    // Sent as the order's site, so commerce reads and moves the order and its stock under that site's context
    const { applied } = await this.nats.send<{ applied: boolean }>(
      scope,
      'commerce',
      'site.orders.applyCourierStatus',
      { id: targetId, shipmentStatus: status },
    );
    this.logger.log(
      `Shipment ${shipmentId} ${status} → order ${reference.id} ${applied ? 'updated' : 'left as it is'}`,
    );
  }
}
