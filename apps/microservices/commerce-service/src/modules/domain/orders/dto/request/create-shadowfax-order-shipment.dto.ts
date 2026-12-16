import { Equals, IsIn } from 'class-validator';
import { CreateOrderShipmentDto } from './create-order-shipment.dto';

export const ShadowfaxPickupTypeValues = ['SELLER', 'WAREHOUSE'] as const;
export type ShadowfaxPickupType = (typeof ShadowfaxPickupTypeValues)[number];

export const ShadowfaxReturnTypeValues = ['SELLER', 'ORIGIN'] as const;
export type ShadowfaxReturnType = (typeof ShadowfaxReturnTypeValues)[number];

export class CreateShadowfaxOrderShipmentDto extends CreateOrderShipmentDto {
  @Equals('shadowfax')
  provider: 'shadowfax';

  @IsIn(ShadowfaxPickupTypeValues)
  pickupType: ShadowfaxPickupType;

  @IsIn(ShadowfaxReturnTypeValues)
  returnType: ShadowfaxReturnType;
}
