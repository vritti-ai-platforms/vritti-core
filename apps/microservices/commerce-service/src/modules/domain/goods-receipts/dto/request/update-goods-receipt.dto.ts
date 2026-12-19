import { Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { type TransitLossBearer, transitLossBearerEnum } from '@/db/schema';

export class UpdateGoodsReceiptDto {
  @IsUUID('7')
  id: string;

  @Trim()
  @IsOptional()
  @IsString()
  notes?: string | null;

  // On a receipt from another of our companies' sites, whose loss what is written off is; null clears it
  @IsOptional()
  @IsIn(transitLossBearerEnum.enumValues)
  transitLossBorneBy?: TransitLossBearer | null;

  // Why stock from another of our sites is written off
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  writeOffReason?: string | null;
}
