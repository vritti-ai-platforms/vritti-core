import { ProviderCodeValues } from '@domain/providers/provider-transport';
import { CreateDelhiveryShipmentDto } from './create-delhivery-shipment.dto';
import { CreateShadowfaxShipmentDto } from './create-shadowfax-shipment.dto';

export const CREATE_SHIPMENT_DTOS = {
  [ProviderCodeValues.SHADOWFAX]: CreateShadowfaxShipmentDto,
  [ProviderCodeValues.DELHIVERY]: CreateDelhiveryShipmentDto,
} as const;

export type CreateProviderShipmentDto = CreateShadowfaxShipmentDto | CreateDelhiveryShipmentDto;
