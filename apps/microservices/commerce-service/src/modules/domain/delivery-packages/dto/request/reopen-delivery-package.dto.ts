import { IsNotEmpty, IsUUID } from 'class-validator';

export class ReopenDeliveryPackageDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;
}
