import { IsNotEmpty, IsUUID } from 'class-validator';

export class DeliveryPackageLocationDto {
  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsUUID('7')
  @IsNotEmpty()
  shippingLocationId: string;
}
