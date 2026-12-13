import { Trim } from '@vritti/api-sdk/decorators';
import { IsISO31661Alpha2, IsNotEmpty, IsOptional, IsString, IsUppercase, IsUUID, MaxLength } from 'class-validator';

export class EnsureLegalEntityPartyDto {
  @IsUUID()
  legalEntityId: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsISO31661Alpha2()
  @IsUppercase()
  countryCode: string;

  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  legalName?: string;
}
