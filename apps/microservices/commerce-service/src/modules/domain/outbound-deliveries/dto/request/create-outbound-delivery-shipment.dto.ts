import { Type } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { OutboundDeliveryPickupDto } from './outbound-delivery-pickup.dto';
import { ShipmentDeliveryAddressDto } from './shipment-delivery-address.dto';

export class CreateOutboundDeliveryShipmentDto {
  @IsUUID('7')
  @IsNotEmpty()
  deliveryId: string;

  @ValidateNested()
  @Type(() => OutboundDeliveryPickupDto)
  pickup: OutboundDeliveryPickupDto;

  @IsUUID()
  accountId: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ShipmentDeliveryAddressDto)
  deliveryAddress?: ShipmentDeliveryAddressDto;
}
