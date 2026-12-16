import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { type StockTransferLossBearer, StockTransferLossBearerValues } from '../../constants/stock-transfer.constants';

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

  @ApiPropertyOptional({
    description:
      "Between two legal entities, whose loss it is: SUPPLYING credits it on the supplying company's invoice, RECEIVING keeps the invoice as it stands. Required between legal entities, refused within one",
    enum: Object.values(StockTransferLossBearerValues),
  })
  @IsOptional()
  @IsIn(Object.values(StockTransferLossBearerValues))
  lossBorneBy?: StockTransferLossBearer;

  @ApiProperty({ type: [StockTransferWriteOffLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferWriteOffLineDto)
  lines: StockTransferWriteOffLineDto[];
}
