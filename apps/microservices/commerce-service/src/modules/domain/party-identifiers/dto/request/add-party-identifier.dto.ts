import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class AddPartyIdentifierDto {
  // A format code that identifies the party in its country (PAN, EIN, LEI, …) or a general type (PASSPORT, OTHER, …)
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  idType: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idValue: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}
