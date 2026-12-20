import { Type } from 'class-transformer';
import { IsArray, IsString, IsUUID, MaxLength, ValidateIf, ValidateNested } from 'class-validator';
import { CourierStopDto } from './courier-stop.dto';

export class OutboundDeliveryPickupDto {
  @IsUUID('7')
  siteId: string;

  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  legalEntityId: string | null;

  @ValidateIf((_, value) => value !== null)
  @ValidateNested()
  @Type(() => CourierStopDto)
  address: CourierStopDto | null;

  @IsArray()
  @IsString({ each: true })
  missing: string[];

  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(20)
  postalCode: string | null;
}
