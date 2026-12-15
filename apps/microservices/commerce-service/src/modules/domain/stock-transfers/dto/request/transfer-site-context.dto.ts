import { Type } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class TransferSiteAddressDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  state: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  pincode: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country: string | null;
}

// One site's tax context as the gateway reads it from the platform: its legal entity, tax registration, address and the
// state its address is in
export class TransferSiteContextDto {
  @IsUUID('7')
  siteId: string;

  @IsUUID('7')
  legalEntityId: string;

  // The site's tax registration, or null when it has none
  @IsOptional()
  @IsUUID('7')
  registrationId: string | null;

  @ValidateNested()
  @Type(() => TransferSiteAddressDto)
  address: TransferSiteAddressDto;

  // The tax jurisdiction of the site's state, or null when the site has none set
  @IsOptional()
  @IsUUID('7')
  stateJurisdictionId: string | null;
}
