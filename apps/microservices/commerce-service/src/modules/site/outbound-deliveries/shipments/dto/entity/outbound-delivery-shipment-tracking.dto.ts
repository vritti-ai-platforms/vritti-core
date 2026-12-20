import {
  type LogisticsShipmentEvent,
  ShipmentEventDto,
} from '../../../shipping/dto/entity/outbound-delivery-shipment.dto';

export type LogisticsTracking = {
  shipmentId: string;
  live: boolean;
  checkedAt: string;
  status: string;
  expectedDeliveryAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  lastProviderUpdateAt?: string | null;
  packages: {
    packageId: string | null;
    sequence: number;
    awbNumber: string | null;
    status: string;
    events: LogisticsShipmentEvent[];
  }[];
};

export class OutboundDeliveryShipmentTrackingPackageDto {
  packageId: string | null;
  sequence: number;
  awbNumber: string | null;
  status: string;
  events: ShipmentEventDto[];

  // Returns where one package stands by its courier's answer, with what the courier listed for it
  static from(parcel: LogisticsTracking['packages'][number]): OutboundDeliveryShipmentTrackingPackageDto {
    const dto = new OutboundDeliveryShipmentTrackingPackageDto();
    dto.packageId = parcel.packageId;
    dto.sequence = parcel.sequence;
    dto.awbNumber = parcel.awbNumber;
    dto.status = parcel.status;
    dto.events = parcel.events.map(ShipmentEventDto.from);
    return dto;
  }
}

export class OutboundDeliveryShipmentTrackingDto {
  shipmentId: string;
  live: boolean;
  checkedAt: string;
  status: string;
  expectedDeliveryAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  lastCourierUpdateAt: string | null;
  packages: OutboundDeliveryShipmentTrackingPackageDto[];

  // Returns the part of a courier's tracking answer the order page shows
  static from(tracking: LogisticsTracking): OutboundDeliveryShipmentTrackingDto {
    const dto = new OutboundDeliveryShipmentTrackingDto();
    dto.shipmentId = tracking.shipmentId;
    dto.live = tracking.live;
    dto.checkedAt = tracking.checkedAt;
    dto.status = tracking.status;
    dto.expectedDeliveryAt = tracking.expectedDeliveryAt;
    dto.pickedUpAt = tracking.pickedUpAt;
    dto.deliveredAt = tracking.deliveredAt;
    dto.lastCourierUpdateAt = tracking.lastProviderUpdateAt ?? null;
    dto.packages = tracking.packages.map(OutboundDeliveryShipmentTrackingPackageDto.from);
    return dto;
  }
}
