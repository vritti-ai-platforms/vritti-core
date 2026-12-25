import { Trim } from '@vritti/api-sdk/decorators';
import { ArrayMinSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateVariantDto {
  @IsUUID('7')
  offeringId: string;

  @IsUUID('7')
  salesUomId: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('7', { each: true })
  valueIds: string[];

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  externalSku?: string | null;
}
