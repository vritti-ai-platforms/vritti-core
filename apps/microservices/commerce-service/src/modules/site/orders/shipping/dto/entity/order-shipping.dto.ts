import type { OrderShipmentDto, ShipmentAddress } from './order-shipment.dto';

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

export class OrderCourierOptionDto {
  accountId: string;
  providerCode: string;
  label: string;
  mode: string;
  logoLightUrl: string | null;
  logoDarkUrl: string | null;

  // Returns a courier account of the site as the order page offers it
  static from(account: LogisticsCourierAccount): OrderCourierOptionDto {
    const dto = new OrderCourierOptionDto();
    dto.accountId = account.id;
    dto.providerCode = account.providerCode;
    dto.label = account.label;
    dto.mode = account.mode;
    dto.logoLightUrl = account.logoLightUrl ?? null;
    dto.logoDarkUrl = account.logoDarkUrl ?? null;
    return dto;
  }
}

export type OrderShippingDto = {
  couriers: OrderCourierOptionDto[];
  pickupAddress: ShipmentAddress | null;
  pickupMissing: string[];
  shipments: OrderShipmentDto[];
};
