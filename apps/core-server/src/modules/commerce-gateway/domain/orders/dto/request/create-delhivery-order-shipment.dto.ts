import { ApiHideProperty, ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Equals, IsEmail, IsOptional, Matches, MaxLength } from 'class-validator';
import { CreateOrderShipmentDto } from './create-order-shipment.dto';

export class CreateDelhiveryOrderShipmentDto extends CreateOrderShipmentDto {
  @ApiHideProperty()
  @Equals('delhivery')
  provider: 'delhivery';

  @ApiProperty({ description: 'The day Delhivery is asked to collect, on the site’s clock', example: '2026-11-28' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Pickup date must be a date' })
  pickupDate: string;

  @ApiProperty({ description: 'The time of that day, on the 24-hour clock', example: '14:00' })
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'Pickup time must be a time' })
  pickupTime: string;

  @ApiPropertyOptional({
    description: 'A contact email for the site, needed the first time Delhivery registers it as a pickup place',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  pickupEmail?: string;
}
