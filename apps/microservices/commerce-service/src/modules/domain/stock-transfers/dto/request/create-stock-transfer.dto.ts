import { Trim } from '@vritti/api-sdk/decorators';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateStockTransferDto {
  // An internal supplier: the site of ours the stock comes from
  @IsUUID('7')
  supplierId: string;

  // A purchasing organization serving the site, in which the internal supplier is enrolled
  @IsUUID('7')
  purchasingOrganizationId: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
