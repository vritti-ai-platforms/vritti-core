import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsUUID, Matches, MaxLength, ValidateNested } from 'class-validator';
import { ShipmentDeliveryAddressDto } from './shipment-delivery-address.dto';

const SHIPMENT_PICKUP_TYPES = ['SELLER', 'WAREHOUSE'] as const;
const SHIPMENT_RETURN_TYPES = ['SELLER', 'ORIGIN'] as const;

export class CreateOrderShipmentDto {
  @ApiProperty({ description: 'The courier account to book with, one of those enabled for the site' })
  @IsUUID()
  accountId: string;

  @ApiPropertyOptional({
    description: "Where to deliver instead of the order's own address, for an order whose address a courier can't use",
    type: ShipmentDeliveryAddressDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ShipmentDeliveryAddressDto)
  deliveryAddress?: ShipmentDeliveryAddressDto;

  @ApiPropertyOptional({
    description: 'The day the courier is asked to collect, for a courier that must be asked (Delhivery)',
    example: '2026-11-28',
  })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Pickup date must be a date' })
  pickupDate?: string;

  @ApiPropertyOptional({ description: 'The time of that day, on the 24-hour clock', example: '14:00' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Pickup time must be a time' })
  pickupTime?: string;

  @ApiPropertyOptional({
    description: 'A contact email for the site, needed the first time a courier registers it as a pickup place',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  pickupEmail?: string;

  @ApiPropertyOptional({
    description:
      'Who hands the parcel to the courier: the store or a warehouse, for a courier that offers the choice (Shadowfax)',
    enum: SHIPMENT_PICKUP_TYPES,
  })
  @IsOptional()
  @IsIn(SHIPMENT_PICKUP_TYPES)
  pickupType?: (typeof SHIPMENT_PICKUP_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Where an undelivered parcel goes back: the store or the origin warehouse (Shadowfax)',
    enum: SHIPMENT_RETURN_TYPES,
  })
  @IsOptional()
  @IsIn(SHIPMENT_RETURN_TYPES)
  returnType?: (typeof SHIPMENT_RETURN_TYPES)[number];
}
