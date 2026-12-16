import {
  ProviderCodeValues,
  type ShipmentPickupType,
  ShipmentPickupTypeValues,
  type ShipmentReturnType,
  ShipmentReturnTypeValues,
} from '@domain/providers/provider-transport';
import { Equals, IsIn } from 'class-validator';
import { CreateShipmentDto } from './shipment-requests.dto';

export class CreateShadowfaxShipmentDto extends CreateShipmentDto {
  @Equals(ProviderCodeValues.SHADOWFAX)
  providerCode: typeof ProviderCodeValues.SHADOWFAX;

  @IsIn(ShipmentPickupTypeValues)
  pickupType: ShipmentPickupType;

  @IsIn(ShipmentReturnTypeValues)
  returnType: ShipmentReturnType;
}
