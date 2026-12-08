import { IsNotEmpty, IsUUID } from 'class-validator';

export class MoveOrderPackageDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsUUID('7')
  @IsNotEmpty()
  shippingLocationId: string;
}
