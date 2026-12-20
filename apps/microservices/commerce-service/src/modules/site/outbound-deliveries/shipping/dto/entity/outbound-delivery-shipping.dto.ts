import type { OutboundDeliveryShipmentDto, ShipmentAddress } from './outbound-delivery-shipment.dto';

export type LogisticsCourierAccount = {
  id: string;
  providerCode: string;
  label: string;
  mode: string;
  pricingBasis: string;
  volumetricDivisor: number;
  multiPackageEnabled: boolean;
  logoLightUrl?: string | null;
  logoDarkUrl?: string | null;
};

export class OutboundDeliveryCourierOptionDto {
  accountId: string;
  providerCode: string;
  label: string;
  mode: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;

  // Returns a courier account of the site as the order page offers it
  static from(account: LogisticsCourierAccount): OutboundDeliveryCourierOptionDto {
    const dto = new OutboundDeliveryCourierOptionDto();
    dto.accountId = account.id;
    dto.providerCode = account.providerCode;
    dto.label = account.label;
    dto.mode = account.mode;
    dto.logoLightUrl = account.logoLightUrl ?? null;
    dto.logoDarkUrl = account.logoDarkUrl ?? null;
    return dto;
  }
}

export type OutboundDeliveryShippingDto = {
  couriers: OutboundDeliveryCourierOptionDto[];
  pickupAddress: ShipmentAddress | null;
  pickupMissing: string[];
  shipments: OutboundDeliveryShipmentDto[];
};
