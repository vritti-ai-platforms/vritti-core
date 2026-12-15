import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateInternalSupplierDto {
  @IsUUID('7')
  siteId: string;

  @IsString()
  @MaxLength(100)
  siteCode: string;

  @IsUUID('7')
  legalEntityId: string;

  @IsCurrencyCode()
  currencyCode: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsUUID('7', { each: true })
  purchasingOrganizationIds: string[];
}
