import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength, ValidateNested } from 'class-validator';

export class CourierStopDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  phone: string;

  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;
}
