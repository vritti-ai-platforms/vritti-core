import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreatePurchaseDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string | null;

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
}
