import { CreateDelhiveryOrderShipmentDto } from './create-delhivery-order-shipment.dto';
import { CreateShadowfaxOrderShipmentDto } from './create-shadowfax-order-shipment.dto';

export type CreateProviderOrderShipmentDto = CreateShadowfaxOrderShipmentDto | CreateDelhiveryOrderShipmentDto;

export const CREATE_ORDER_SHIPMENT_DTOS = {
  shadowfax: CreateShadowfaxOrderShipmentDto,
  delhivery: CreateDelhiveryOrderShipmentDto,
} as const;
