import { IsNumber, IsPositive, Max } from 'class-validator';
import { MAX_UOM_QTY } from '@/db/schema';

// What a batch is measured at as it is entered; its unit is the one of the item that varies by batch
export class BatchSizeDto {
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty: number;

  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_UOM_QTY)
  primaryUomQty: number;
}
