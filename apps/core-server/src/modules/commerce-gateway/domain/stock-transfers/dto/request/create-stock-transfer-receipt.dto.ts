import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';

export class StockTransferReceiptLineDto {
  @ApiProperty({ description: 'The issue line (batch) received' })
  @IsUUID('7')
  issueLineId: string;

  @ApiProperty({ description: "Quantity received, in the item's stock unit", example: 5 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  stockQty: number;

  @ApiProperty({ description: 'A storage location of the receiving site to put it away at' })
  @IsUUID('7')
  locationId: string;
}

export class CreateStockTransferReceiptDto {
  @ApiPropertyOptional({ description: 'Receipt date (YYYY-MM-DD); today at the receiving site when left out' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'receiptDate must be YYYY-MM-DD' })
  receiptDate?: string | null;

  @ApiProperty({ type: [StockTransferReceiptLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferReceiptLineDto)
  lines: StockTransferReceiptLineDto[];
}
