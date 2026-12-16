import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { Equals, IsIn } from 'class-validator';
import { CreateOrderShipmentDto } from './create-order-shipment.dto';

export const ShadowfaxPickupTypeValues = ['SELLER', 'WAREHOUSE'] as const;
export type ShadowfaxPickupType = (typeof ShadowfaxPickupTypeValues)[number];

export const ShadowfaxReturnTypeValues = ['SELLER', 'ORIGIN'] as const;
export type ShadowfaxReturnType = (typeof ShadowfaxReturnTypeValues)[number];

export class CreateShadowfaxOrderShipmentDto extends CreateOrderShipmentDto {
  @ApiHideProperty()
  @Equals('shadowfax')
  provider: 'shadowfax';

  @ApiProperty({
    description:
      'Who hands the parcel to Shadowfax: a rider collects from the store, or it is handed over at a warehouse',
    enum: ShadowfaxPickupTypeValues,
  })
  @IsIn(ShadowfaxPickupTypeValues)
  pickupType: ShadowfaxPickupType;

  @ApiProperty({
    description: 'Where an undelivered parcel goes back; a warehouse pickup always goes back to the origin',
    enum: ShadowfaxReturnTypeValues,
  })
  @IsIn(ShadowfaxReturnTypeValues)
  returnType: ShadowfaxReturnType;
}
