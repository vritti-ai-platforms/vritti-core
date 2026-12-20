import type { OutboundDeliveryShipmentLabelDto } from './outbound-delivery-shipment-labels.dto';

// Whether a delivery's labels could be had from its courier, and why not
export const OutboundDeliveryLabelsStatusValues = {
  READY: 'READY',
  UNBOOKED: 'UNBOOKED',
  UNREADABLE: 'UNREADABLE',
  THROTTLED: 'THROTTLED',
} as const;

interface OutboundDeliveryLabelsBase {
  deliveryId: string;
  deliveryNumber: string;
}

// One delivery's labels: every package's label link of its booked shipment, or why there are none
export type OutboundDeliveryLabelsDto =
  | (OutboundDeliveryLabelsBase & {
      status: typeof OutboundDeliveryLabelsStatusValues.READY;
      shipmentId: string;
      labels: OutboundDeliveryShipmentLabelDto[];
    })
  | (OutboundDeliveryLabelsBase & {
      status:
        | typeof OutboundDeliveryLabelsStatusValues.UNBOOKED
        | typeof OutboundDeliveryLabelsStatusValues.UNREADABLE
        | typeof OutboundDeliveryLabelsStatusValues.THROTTLED;
    });

export class OutboundDeliveriesLabelsDto {
  deliveries: OutboundDeliveryLabelsDto[];

  // Returns each delivery's labels, in the order the deliveries were asked for
  static from(deliveries: OutboundDeliveryLabelsDto[]): OutboundDeliveriesLabelsDto {
    const dto = new OutboundDeliveriesLabelsDto();
    dto.deliveries = deliveries;
    return dto;
  }
}
