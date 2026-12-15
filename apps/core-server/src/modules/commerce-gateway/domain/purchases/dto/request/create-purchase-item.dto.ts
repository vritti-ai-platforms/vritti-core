import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Matches } from 'class-validator';

export class CreatePurchaseItemDto {
  @ApiProperty({ description: 'Inventory item ID' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({ description: "Site the item is bought for, one of the purchasing organization's" })
  @IsUUID('7')
  siteId: string;

  @ApiPropertyOptional({
    description: "Purchasing group the item goes to, one of the caller's; else the site item's group",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  @ApiProperty({ description: "Quantity needed, in the item's primary unit", example: 100 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty: number;

  @ApiPropertyOptional({ description: 'Date the item is needed by (YYYY-MM-DD)', example: '2026-11-20' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string;

  @ApiPropertyOptional({
    description:
      "Day the supplier is ordered (YYYY-MM-DD), not after today at the site; the item's new allocations take it and are priced on it",
    example: '2026-12-10',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  defaultOrderDate?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Notes', nullable: true })
  @IsOptional()
  @IsString()
  notes?: string | null;
}
