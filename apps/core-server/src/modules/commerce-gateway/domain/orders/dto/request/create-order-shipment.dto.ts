import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { ShipmentDeliveryAddressDto } from './shipment-delivery-address.dto';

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
}
