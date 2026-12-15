import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class StockTransferWriteOffLineDto {
  @IsUUID('7')
  issueLineId: string;

  // In the item's stock unit
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  stockQty: number;
}

export class CreateStockTransferWriteOffDto {
  // The transfer
  @IsUUID('7')
  id: string;

  // Why the stock never arrived: lost, damaged on the way
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferWriteOffLineDto)
  lines: StockTransferWriteOffLineDto[];
}
