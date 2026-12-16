import { type LogisticsShipmentEvent, ShipmentEventDto } from '../../../shipping/dto/entity/order-shipment.dto';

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

export class OrderShipmentTrackingPackageDto {
  packageId: string | null;
  sequence: number;
  awbNumber: string | null;
  status: string;
  events: ShipmentEventDto[];

  // Returns where one package stands by its courier's answer, with what the courier listed for it
  static from(parcel: LogisticsTracking['packages'][number]): OrderShipmentTrackingPackageDto {
    const dto = new OrderShipmentTrackingPackageDto();
    dto.packageId = parcel.packageId;
    dto.sequence = parcel.sequence;
    dto.awbNumber = parcel.awbNumber;
    dto.status = parcel.status;
    dto.events = parcel.events.map(ShipmentEventDto.from);
    return dto;
  }
}

export class OrderShipmentTrackingDto {
  shipmentId: string;
  live: boolean;
  checkedAt: string;
  status: string;
  expectedDeliveryAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  lastCourierUpdateAt: string | null;
  packages: OrderShipmentTrackingPackageDto[];

  // Returns the part of a courier's tracking answer the order page shows
  static from(tracking: LogisticsTracking): OrderShipmentTrackingDto {
    const dto = new OrderShipmentTrackingDto();
    dto.shipmentId = tracking.shipmentId;
    dto.live = tracking.live;
    dto.checkedAt = tracking.checkedAt;
    dto.status = tracking.status;
    dto.expectedDeliveryAt = tracking.expectedDeliveryAt;
    dto.pickedUpAt = tracking.pickedUpAt;
    dto.deliveredAt = tracking.deliveredAt;
    dto.lastCourierUpdateAt = tracking.lastProviderUpdateAt ?? null;
    dto.packages = tracking.packages.map(OrderShipmentTrackingPackageDto.from);
    return dto;
  }
}
