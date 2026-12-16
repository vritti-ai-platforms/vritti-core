import { Equals, IsEmail, IsOptional, Matches, MaxLength } from 'class-validator';
import { CreateOrderShipmentDto } from './create-order-shipment.dto';

export class CreateDelhiveryOrderShipmentDto extends CreateOrderShipmentDto {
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
