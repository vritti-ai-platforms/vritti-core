import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateCatalogDto {
  @IsUUID('7')
  distributionChannelId: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsUUID('7')
  pricingSchemeId: string;

  @IsBoolean()
  taxInclusive: boolean;
}
