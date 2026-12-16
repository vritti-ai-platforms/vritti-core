import { Type } from 'class-transformer';
import {
  IsInt,
  IsISO31661Alpha2,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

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
  postalCode: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country: string | null;
}

// One site's tax context as the gateway reads it from the platform: its legal entity with that entity's country,
// currency and fiscal year, the site's tax registration, address and the region its address is in
export class TransferSiteContextDto {
  @IsUUID('7')
  siteId: string;

  @IsUUID('7')
  legalEntityId: string;

  // The currency the site's legal entity keeps its books in
  @IsString()
  @Length(3, 3)
  currencyCode: string;

  // The country of the site's legal entity
  @IsISO31661Alpha2()
  countryCode: string;

  // The month (1–12) the legal entity's fiscal year starts in
  @IsInt()
  @Min(1)
  @Max(12)
  fiscalYearStartMonth: number;

  // The site's tax registration, or null when it has none
  @IsOptional()
  @IsUUID('7')
  registrationId: string | null;

  @ValidateNested()
  @Type(() => TransferSiteAddressDto)
  address: TransferSiteAddressDto;

  // The tax jurisdiction of the site's region, or null when the site has none set
  @IsOptional()
  @IsUUID('7')
  stateJurisdictionId: string | null;
}
