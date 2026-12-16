import { AddressDto } from '@vritti/api-sdk/address';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

export class ShipmentDeliveryAddressDto {
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;
}
