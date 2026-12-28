import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsPositive, Max } from 'class-validator';
import { MAX_UOM_DECIMALS, MAX_UOM_QTY } from './max-uom-qty';

// What a batch is measured at, for an item with a unit whose size varies by batch
export class BatchSizeDto {
  @ApiProperty({ description: "How much of the item's unit that varies by batch was measured, such as 10 wheels" })
  @IsNumber({ maxDecimalPlaces: MAX_UOM_DECIMALS }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_UOM_QTY)
  uomQty: number;

  @ApiProperty({ description: "What that comes to in the item's stock unit, such as 98.5 kg" })
  @IsNumber({ maxDecimalPlaces: MAX_UOM_DECIMALS }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_UOM_QTY)
  primaryUomQty: number;
}
