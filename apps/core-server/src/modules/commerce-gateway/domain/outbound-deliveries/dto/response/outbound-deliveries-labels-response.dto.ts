import type { OutboundDeliveryShipmentLabelResponseDto } from './outbound-delivery-shipment-tracking-response.dto';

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
export type OutboundDeliveryLabelsResponseDto =
  | (OutboundDeliveryLabelsBase & {
      status: typeof OutboundDeliveryLabelsStatusValues.READY;
      shipmentId: string;
      labels: OutboundDeliveryShipmentLabelResponseDto[];
    })
  | (OutboundDeliveryLabelsBase & {
      status:
        | typeof OutboundDeliveryLabelsStatusValues.UNBOOKED
        | typeof OutboundDeliveryLabelsStatusValues.UNREADABLE
        | typeof OutboundDeliveryLabelsStatusValues.THROTTLED;
    });

export interface OutboundDeliveriesLabelsResponseDto {
  deliveries: OutboundDeliveryLabelsResponseDto[];
}
