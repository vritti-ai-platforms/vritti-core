import { IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CreateDeliveryPackageDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsOptional()
  @IsUUID('7')
  packagingTypeId?: string | null;
}
