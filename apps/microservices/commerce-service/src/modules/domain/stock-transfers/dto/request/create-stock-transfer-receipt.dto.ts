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
  @IsUUID('7')
  issueLineId: string;

  // In the item's stock unit
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  stockQty: number;

  // A storage location of the receiving site
  @IsUUID('7')
  locationId: string;
}

export class CreateStockTransferReceiptDto {
  // The transfer
  @IsUUID('7')
  id: string;

  // Today at the receiving site when left out
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'receiptDate must be YYYY-MM-DD' })
  receiptDate?: string | null;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferReceiptLineDto)
  lines: StockTransferReceiptLineDto[];
}
