import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSitePurchaseDto {
  // The purchasing organization buying it, one serving the site
  @IsUUID()
  purchasingOrganizationId: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
