import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

// Where a shipment is delivered instead of the order's own address, and who receives it there
export class ShipmentDeliveryAddressDto {
  @Trim()
  @ApiPropertyOptional({ description: 'Who receives it, when not the customer named on the order' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @Trim()
  @ApiPropertyOptional({ description: "The receiver's phone, when not the order's" })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @ApiProperty({ type: AddressDto })
  @ValidateNested()
  @Type(() => AddressDto)
  address: AddressDto;
}
