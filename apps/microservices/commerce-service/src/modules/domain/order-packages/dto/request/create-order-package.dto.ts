import { IsNotEmpty, IsOptional, IsUUID } from 'class-validator';

export class CreateOrderPackageDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsOptional()
  @IsUUID('7')
  packagingTypeId?: string | null;
}
