import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsInt,
  IsISO31661Alpha2,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUppercase,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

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

  @IsInt()
  @Min(1)
  @Max(12)
  fiscalYearStartMonth: number;

  @IsOptional()
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  tradeName?: string;
}
