import type { ShipmentPackageDto } from '@domain/shipment-packages/dto/entity/shipment-package.dto';
import type {
  LogisticsAccountMode,
  Shipment,
  ShipmentAddress,
  ShipmentItem,
  ShipmentPaymentMode,
  ShipmentStatus,
} from '@/db/schema';

// One thing the provider reported about a parcel, as its history shows it
export class ShipmentEventDto {
  id: string;
  status: ShipmentStatus;
  providerStatus: string;
  providerStatusText: string | null;
  remarks: string | null;
  location: string | null;
  occurredAt: Date;
  packageSequence: number | null;
}

// A shipment with its packages and its history. Money crosses NATS as a string of minor units: JSON has no bigint
export class ShipmentDto {
  id: string;
  legalEntityId: string | null;
  siteId: string | null;
  accountId: string;
  providerCode: string;
  mode: LogisticsAccountMode;
  reference: { type: string; id: string };
  targetId: string | null;
  status: ShipmentStatus;
  providerStatus: string | null;
  awbNumber: string | null;
  providerOrderId: string | null;
  clientOrderId: string;
  paymentMode: ShipmentPaymentMode;
  codAmount: string;
  declaredValue: string;
  currency: string;
  chargeAmount: string | null;
  chargeTaxAmount: string | null;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  pickupAddress: ShipmentAddress;
  deliveryAddress: ShipmentAddress;
  returnAddress: ShipmentAddress;
  items: ShipmentItem[];
  labelUrl: string | null;
  trackingUrl: string | null;
  remarks: string | null;
  expectedDeliveryAt: Date | null;
  bookedAt: Date | null;
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  lastProviderUpdateAt: Date | null;
  // By sequence; none for a shipment booked before packages were kept
  packages: ShipmentPackageDto[];
  // Oldest first
  events: ShipmentEventDto[];

  static from(
    entity: Shipment,
    events: ShipmentEventDto[] = [],
    packages: ShipmentPackageDto[] = [],
    lastProviderUpdateAt: Date | null = null,
  ): ShipmentDto {
    const dto = new ShipmentDto();
    dto.id = entity.id;
    dto.legalEntityId = entity.legalEntityId ?? null;
    dto.siteId = entity.siteId ?? null;
    dto.accountId = entity.accountId;
    dto.providerCode = entity.providerCode;
    dto.mode = entity.mode;
    dto.reference = { type: entity.referenceType, id: entity.referenceId };
    dto.targetId = entity.targetId ?? null;
    dto.status = entity.status;
    dto.providerStatus = entity.providerStatus ?? null;
    dto.awbNumber = entity.awbNumber ?? null;
    dto.providerOrderId = entity.providerOrderId ?? null;
    dto.clientOrderId = entity.clientOrderId ?? entity.idempotencyKey;
    dto.paymentMode = entity.paymentMode;
    dto.codAmount = entity.codAmount.toString();
    dto.declaredValue = entity.declaredValue.toString();
    dto.currency = entity.currency;
    dto.chargeAmount = entity.chargeAmount?.toString() ?? null;
    dto.chargeTaxAmount = entity.chargeTaxAmount?.toString() ?? null;
    dto.weightGrams = entity.weightGrams;
    dto.lengthCm = entity.lengthCm ?? null;
    dto.widthCm = entity.widthCm ?? null;
    dto.heightCm = entity.heightCm ?? null;
    dto.pickupAddress = entity.pickupAddress;
    dto.deliveryAddress = entity.deliveryAddress;
    dto.returnAddress = entity.returnAddress;
    dto.items = entity.items;
    dto.labelUrl = entity.labelUrl ?? null;
    dto.trackingUrl = entity.trackingUrl ?? null;
    dto.remarks = entity.remarks ?? null;
    dto.expectedDeliveryAt = entity.expectedDeliveryAt ?? null;
    dto.bookedAt = entity.bookedAt ?? null;
    dto.pickedUpAt = entity.pickedUpAt ?? null;
    dto.deliveredAt = entity.deliveredAt ?? null;
    dto.cancelledAt = entity.cancelledAt ?? null;
    dto.createdAt = entity.createdAt;
    dto.updatedAt = entity.updatedAt;
    dto.lastProviderUpdateAt = lastProviderUpdateAt;
    dto.packages = packages;
    dto.events = events;
    return dto;
  }
}
