import { IsNotEmpty, IsUUID, MaxLength } from 'class-validator';

export class CheckProviderServiceabilityDto {
  @IsUUID()
  accountId: string;

  @IsNotEmpty()
  @MaxLength(20)
  pickupPostalCode: string;

  @IsNotEmpty()
  @MaxLength(20)
  deliveryPostalCode: string;
}
