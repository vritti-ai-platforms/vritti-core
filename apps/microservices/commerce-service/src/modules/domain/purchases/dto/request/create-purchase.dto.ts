import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreatePurchaseDto {
  @Trim()
  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsBoolean()
  quotationsRequired: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  minQuotations?: number;

  // A site of the purchasing organization the purchase is handed to, as that site's own draft
  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}
