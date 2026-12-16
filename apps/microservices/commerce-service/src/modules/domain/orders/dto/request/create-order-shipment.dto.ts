import { Type } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { OrderPickupDto } from './order-pickup.dto';
import { ShipmentDeliveryAddressDto } from './shipment-delivery-address.dto';

export class CreateOrderShipmentDto {
  @IsUUID('7')
  @IsNotEmpty()
  orderId: string;

  @ValidateNested()
  @Type(() => OrderPickupDto)
  pickup: OrderPickupDto;

  @IsUUID()
  accountId: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ShipmentDeliveryAddressDto)
  deliveryAddress?: ShipmentDeliveryAddressDto;
}
