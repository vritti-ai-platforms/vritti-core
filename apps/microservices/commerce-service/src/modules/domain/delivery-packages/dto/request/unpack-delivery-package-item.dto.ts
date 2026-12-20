import { IsNotEmpty, IsUUID } from 'class-validator';

export class UnpackDeliveryPackageItemDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageItemId: string;
}
