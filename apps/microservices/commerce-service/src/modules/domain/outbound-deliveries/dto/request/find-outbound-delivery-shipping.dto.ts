import { Type } from 'class-transformer';
import { IsNotEmpty, IsUUID, ValidateNested } from 'class-validator';
import { OutboundDeliveryPickupDto } from './outbound-delivery-pickup.dto';

export class FindOutboundDeliveryShippingDto {
  @IsUUID('7')
  @IsNotEmpty()
  deliveryId: string;

  @ValidateNested()
  @Type(() => OutboundDeliveryPickupDto)
  pickup: OutboundDeliveryPickupDto;
}
