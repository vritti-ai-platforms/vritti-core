import type { ShipmentStatus } from '@/db/schema';
import type { ShipmentEventDto } from './shipment.dto';

export class ShipmentTrackingPackageDto {
  packageId: string | null;
  sequence: number;
  awbNumber: string | null;
  status: ShipmentStatus;
  events: ShipmentEventDto[];
}

export class ShipmentTrackingDto {
  shipmentId: string;
  live: boolean;
  checkedAt: Date;
  status: ShipmentStatus;
  expectedDeliveryAt: Date | null;
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  lastProviderUpdateAt: Date | null;
  packages: ShipmentTrackingPackageDto[];
}
