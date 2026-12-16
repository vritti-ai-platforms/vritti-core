import { ProviderCodeValues } from '@domain/providers/provider-transport';
import { Equals, IsEmail, IsOptional, Matches, MaxLength } from 'class-validator';
import { CreateShipmentDto } from './shipment-requests.dto';

export class CreateDelhiveryShipmentDto extends CreateShipmentDto {
  @Equals(ProviderCodeValues.DELHIVERY)
  providerCode: typeof ProviderCodeValues.DELHIVERY;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  pickupDate: string;

  @Matches(/^\d{2}:\d{2}$/)
  pickupTime: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  pickupEmail?: string;
}
