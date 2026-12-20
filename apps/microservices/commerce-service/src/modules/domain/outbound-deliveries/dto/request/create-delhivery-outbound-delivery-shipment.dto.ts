import { Equals, IsEmail, IsOptional, Matches, MaxLength } from 'class-validator';
import { CreateOutboundDeliveryShipmentDto } from './create-outbound-delivery-shipment.dto';

export class CreateDelhiveryShipmentDto extends CreateOutboundDeliveryShipmentDto {
  @Equals('delhivery')
  provider: 'delhivery';

  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Pickup date must be a date' })
  pickupDate: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Pickup time must be a time' })
  pickupTime: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  pickupEmail?: string;
}
