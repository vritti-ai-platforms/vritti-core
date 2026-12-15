import { ApiProperty } from '@nestjs/swagger';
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
  @ApiProperty({ description: 'The issue line (batch) written off' })
  @IsUUID('7')
  issueLineId: string;

  @ApiProperty({ description: "Quantity written off, in the item's stock unit", example: 2 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  stockQty: number;
}

export class CreateStockTransferWriteOffDto {
  @ApiProperty({ description: 'Why the stock never arrived', maxLength: 1000, example: 'Damaged on the way' })
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;

  @ApiProperty({ type: [StockTransferWriteOffLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferWriteOffLineDto)
  lines: StockTransferWriteOffLineDto[];
}
