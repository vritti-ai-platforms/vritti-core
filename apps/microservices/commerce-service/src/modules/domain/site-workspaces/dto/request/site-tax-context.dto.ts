import { AddressDto } from '@vritti/api-sdk/address';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class InternalSupplySalesAreaDto {
  @IsUUID('7')
  salesOrganizationId: string;

  @IsUUID('7')
  distributionChannelId: string;
}

// One site as the gateway reads it from the platform: its name, its legal entity with that entity's country, currency
// and fiscal year, the site's tax registration and its address
export class SiteTaxContextDto {
  @IsUUID('7')
  siteId: string;

  @IsString()
  @IsNotEmpty()
  name: string;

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
  @Type(() => AddressDto)
  address: AddressDto;

  // The sales organization and channel the site supplies the organization's other sites under, or null until its
  // internal supply sales area is set
  @IsOptional()
  @ValidateNested()
  @Type(() => InternalSupplySalesAreaDto)
  internalSupply: InternalSupplySalesAreaDto | null;
}
