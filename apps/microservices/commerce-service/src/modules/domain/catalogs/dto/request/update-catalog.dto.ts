import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class UpdateCatalogDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsUUID('7')
  pricingSchemeId: string;

  @IsBoolean()
  taxInclusive: boolean;
}
