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
import { type StockTransferLossBearer, StockTransferLossBearerValues } from '@/db/schema';
import { TransferSiteContextDto } from './transfer-site-context.dto';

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

  // Between two legal entities, whose loss it is: the supplying one's credits it on its invoice, the receiving one's
  // keeps the invoice as it stands; never asked within one legal entity
  @IsOptional()
  @IsIn(Object.values(StockTransferLossBearerValues))
  lossBorneBy?: StockTransferLossBearer;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => StockTransferWriteOffLineDto)
  lines: StockTransferWriteOffLineDto[];

  // The supplying site's tax context, as the gateway reads it
  @ValidateNested()
  @Type(() => TransferSiteContextDto)
  supplyingSite: TransferSiteContextDto;
}
