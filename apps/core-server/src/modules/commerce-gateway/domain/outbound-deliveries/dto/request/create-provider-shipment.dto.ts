import { CreateDelhiveryShipmentDto } from './create-delhivery-shipment.dto';
import { CreateShadowfaxShipmentDto } from './create-shadowfax-shipment.dto';

export type CreateProviderShipmentDto = CreateShadowfaxShipmentDto | CreateDelhiveryShipmentDto;

export const OUTBOUND_DELIVERY_SHIPMENT_DTOS = {
  shadowfax: CreateShadowfaxShipmentDto,
  delhivery: CreateDelhiveryShipmentDto,
} as const;
