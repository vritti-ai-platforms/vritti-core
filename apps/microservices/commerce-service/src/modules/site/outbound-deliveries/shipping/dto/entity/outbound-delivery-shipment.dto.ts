import type { Address } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

const MINOR_UNITS = /^\d+$/;

export type ShipmentAddress = { name: string; phone: string; address: Address };

export type LogisticsShipmentEvent = {
  id: string;
  status: string;
  providerStatus: string;
  providerStatusText: string | null;
  remarks: string | null;
  location: string | null;
  occurredAt: string;
  packageSequence?: number | null;
};

export type LogisticsShipmentPackage = {
  id: string;
  packageId: string;
  sequence: number;
  awbNumber: string | null;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  chargedWeightGrams: number;
  status?: string;
  statusAt?: string | null;
};

export type LogisticsShipment = {
  id: string;
  legalEntityId: string | null;
  siteId: string | null;
  accountId: string;
  providerCode: string;
  mode: string;
  status: string;
  awbNumber: string | null;
  clientOrderId?: string | null;
  paymentMode: string;
  codAmount: string;
  currency: string;
  chargeAmount?: string | null;
  chargeTaxAmount?: string | null;
  weightGrams: number;
  pickupAddress: ShipmentAddress;
  deliveryAddress: ShipmentAddress;
  labelUrl: string | null;
  trackingUrl: string | null;
  remarks: string | null;
  expectedDeliveryAt: string | null;
  bookedAt: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
  cancelledAt: string | null;
  createdAt: string;
  lastProviderUpdateAt?: string | null;
  events: LogisticsShipmentEvent[];
  packages?: LogisticsShipmentPackage[];
};

export class ShipmentEventDto {
  id: string;
  status: string;
  providerStatus: string;
  providerStatusText: string | null;
  remarks: string | null;
  location: string | null;
  occurredAt: string;
  packageSequence: number | null;

  // Returns one courier update as the order page shows it
  static from(event: LogisticsShipmentEvent): ShipmentEventDto {
    const dto = new ShipmentEventDto();
    dto.id = event.id;
    dto.status = event.status;
    dto.providerStatus = event.providerStatus;
    dto.providerStatusText = event.providerStatusText;
    dto.remarks = event.remarks;
    dto.location = event.location;
    dto.occurredAt = event.occurredAt;
    dto.packageSequence = event.packageSequence ?? null;
    return dto;
  }
}

export class OutboundDeliveryShipmentPackageDto {
  id: string;
  packageId: string;
  sequence: number;
  awbNumber: string | null;
  weightGrams: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  chargedWeightGrams: number;
  status: string;
  statusAt: string | null;

  // Returns one package of a shipment, standing where its shipment does when it has no status of its own
  static from(parcel: LogisticsShipmentPackage, shipmentStatus: string): OutboundDeliveryShipmentPackageDto {
    const dto = new OutboundDeliveryShipmentPackageDto();
    dto.id = parcel.id;
    dto.packageId = parcel.packageId;
    dto.sequence = parcel.sequence;
    dto.awbNumber = parcel.awbNumber;
    dto.weightGrams = parcel.weightGrams;
    dto.lengthCm = parcel.lengthCm;
    dto.widthCm = parcel.widthCm;
    dto.heightCm = parcel.heightCm;
    dto.chargedWeightGrams = parcel.chargedWeightGrams;
    dto.status = parcel.status ?? shipmentStatus;
    dto.statusAt = parcel.statusAt ?? null;
    return dto;
  }
}

export class OutboundDeliveryShipmentDto {
  id: string;
  accountId: string;
  providerCode: string;
  mode: string;
  status: string;
  awbNumber: string | null;
  clientOrderId: string | null;
  paymentMode: string;
  codAmount: string;
  weightGrams: number;
  pickupAddress: ShipmentAddress;
  deliveryAddress: ShipmentAddress;
  labelUrl: string | null;
  trackingUrl: string | null;
  remarks: string | null;
  expectedDeliveryAt: string | null;
  charge: CurrencyAmountDto | null;
  chargeTax: CurrencyAmountDto | null;
  bookedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  lastCourierUpdateAt: string | null;
  events: ShipmentEventDto[];
  packages: OutboundDeliveryShipmentPackageDto[];

  // Returns the part of a logistics shipment the order page shows
  static from(shipment: LogisticsShipment): OutboundDeliveryShipmentDto {
    const dto = new OutboundDeliveryShipmentDto();
    dto.id = shipment.id;
    dto.accountId = shipment.accountId;
    dto.providerCode = shipment.providerCode;
    dto.mode = shipment.mode;
    dto.status = shipment.status;
    dto.awbNumber = shipment.awbNumber;
    dto.clientOrderId = shipment.clientOrderId ?? null;
    dto.paymentMode = shipment.paymentMode;
    dto.codAmount = shipment.codAmount;
    dto.weightGrams = shipment.weightGrams;
    dto.pickupAddress = shipment.pickupAddress;
    dto.deliveryAddress = shipment.deliveryAddress;
    dto.labelUrl = shipment.labelUrl;
    dto.trackingUrl = shipment.trackingUrl;
    dto.remarks = shipment.remarks;
    dto.expectedDeliveryAt = shipment.expectedDeliveryAt;
    dto.charge = moneyOf(shipment.chargeAmount, shipment.currency);
    dto.chargeTax = moneyOf(shipment.chargeTaxAmount, shipment.currency);
    dto.bookedAt = shipment.bookedAt;
    dto.pickedUpAt = shipment.pickedUpAt ?? null;
    dto.deliveredAt = shipment.deliveredAt ?? null;
    dto.cancelledAt = shipment.cancelledAt;
    dto.createdAt = shipment.createdAt;
    dto.lastCourierUpdateAt = shipment.lastProviderUpdateAt ?? null;
    dto.events = shipment.events.map(ShipmentEventDto.from);
    dto.packages = (shipment.packages ?? []).map((parcel) =>
      OutboundDeliveryShipmentPackageDto.from(parcel, shipment.status),
    );
    return dto;
  }
}

// Returns minor units from logistics as money in major units; null when there is no amount or it cannot be read
function moneyOf(minor: string | null | undefined, currency: string): CurrencyAmountDto | null {
  if (minor == null || !MINOR_UNITS.test(minor)) return null;
  return CurrencyAmountDto.from(BigInt(minor), currency);
}
