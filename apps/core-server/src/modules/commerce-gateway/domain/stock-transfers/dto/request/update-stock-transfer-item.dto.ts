import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNumber, IsOptional, IsPositive, IsUUID, Matches } from 'class-validator';

export class UpdateStockTransferItemDto {
  @ApiPropertyOptional({ description: 'A unit the item can use exactly' })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({ description: 'Quantity in the unit, up to 3 decimals', example: 10 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  unitQty?: number;

  @ApiPropertyOptional({ description: 'Needed-by date (YYYY-MM-DD); null clears it', nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string | null;
}
