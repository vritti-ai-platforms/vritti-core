import { CreateDelhiveryShipmentDto } from './create-delhivery-outbound-delivery-shipment.dto';
import { CreateShadowfaxShipmentDto } from './create-shadowfax-outbound-delivery-shipment.dto';

export type CreateProviderShipmentDto = CreateShadowfaxShipmentDto | CreateDelhiveryShipmentDto;

export const CREATE_OUTBOUND_DELIVERY_SHIPMENT_DTOS = {
  shadowfax: CreateShadowfaxShipmentDto,
  delhivery: CreateDelhiveryShipmentDto,
} as const;
