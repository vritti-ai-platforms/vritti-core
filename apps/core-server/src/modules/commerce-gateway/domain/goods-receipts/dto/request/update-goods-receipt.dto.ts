import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const TRANSIT_LOSS_BEARERS = ['SUPPLYING', 'RECEIVING'] as const;
export type TransitLossBearer = (typeof TRANSIT_LOSS_BEARERS)[number];

export class UpdateGoodsReceiptDto {
  @Trim()
  @ApiPropertyOptional({ description: 'Notes of the receipt; null clears them', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;

  @ApiPropertyOptional({
    description: 'From another of our companies: whose loss what the receipt writes off is; null clears it',
    enum: TRANSIT_LOSS_BEARERS,
    nullable: true,
  })
  @IsOptional()
  @IsIn(TRANSIT_LOSS_BEARERS)
  transitLossBorneBy?: TransitLossBearer | null;

  @Trim()
  @ApiPropertyOptional({
    description: 'Why stock from another of our sites is written off; null clears it',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  writeOffReason?: string | null;
}
