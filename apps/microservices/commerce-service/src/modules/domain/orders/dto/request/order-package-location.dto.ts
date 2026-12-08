import { IsNotEmpty, IsUUID } from 'class-validator';

export class OrderPackageLocationDto {
  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsUUID('7')
  @IsNotEmpty()
  shippingLocationId: string;
}
