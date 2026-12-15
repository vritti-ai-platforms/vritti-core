import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Matches, ValidateIf } from 'class-validator';

export class UpdatePurchaseItemDto {
  @ApiPropertyOptional({ description: "Purchasing group the item goes to, one of the caller's", format: 'uuid' })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('7')
  purchasingGroupId?: string;

  @ApiPropertyOptional({ description: "Quantity needed, in the item's primary unit", example: 100 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty?: number;

  @ApiPropertyOptional({ description: 'Date the item is needed by (YYYY-MM-DD); null clears it', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string | null;

  @ApiPropertyOptional({
    description:
      "Day the supplier is ordered (YYYY-MM-DD), not after today at the site; null clears it. The item's unreleased allocations that kept the old one move with it, those priced from the supplier's list priced again on their new day",
    nullable: true,
    example: '2026-12-10',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  defaultOrderDate?: string | null;

  @Trim()
  @ApiPropertyOptional({ description: 'Notes', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}
