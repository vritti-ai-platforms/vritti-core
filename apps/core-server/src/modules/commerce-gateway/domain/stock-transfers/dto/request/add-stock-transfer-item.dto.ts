import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNumber, IsOptional, IsPositive, IsUUID, Matches } from 'class-validator';

export class AddStockTransferItemDto {
  @ApiProperty({ description: 'An inventory item both sites carry' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({ description: 'A unit the item can use exactly' })
  @IsUUID('7')
  uomId: string;

  @ApiProperty({ description: 'Quantity in uomId, up to 3 decimals', example: 10 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  unitQty: number;

  @ApiPropertyOptional({ description: 'Date the receiving site needs it by (YYYY-MM-DD)', example: '2026-12-20' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string | null;
}
