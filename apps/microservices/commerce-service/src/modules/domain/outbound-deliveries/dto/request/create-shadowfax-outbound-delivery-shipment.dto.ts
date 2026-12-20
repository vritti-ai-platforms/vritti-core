import { Equals, IsIn } from 'class-validator';
import { CreateOutboundDeliveryShipmentDto } from './create-outbound-delivery-shipment.dto';

export const ShadowfaxPickupTypeValues = ['SELLER', 'WAREHOUSE'] as const;
export type ShadowfaxPickupType = (typeof ShadowfaxPickupTypeValues)[number];

export const ShadowfaxReturnTypeValues = ['SELLER', 'ORIGIN'] as const;
export type ShadowfaxReturnType = (typeof ShadowfaxReturnTypeValues)[number];

export class CreateShadowfaxShipmentDto extends CreateOutboundDeliveryShipmentDto {
  @Equals('shadowfax')
  provider: 'shadowfax';

  @IsIn(ShadowfaxPickupTypeValues)
  pickupType: ShadowfaxPickupType;

  @IsIn(ShadowfaxReturnTypeValues)
  returnType: ShadowfaxReturnType;
}
