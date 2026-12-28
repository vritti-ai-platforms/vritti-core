import { ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { PriceScaleDto } from './price-scale.dto';

export class UpdateSupplierItemPriceDto {
  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Unit price for this validity window' })
  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto;

  @ApiPropertyOptional({
    description:
      'Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves; only for an item with a unit measuring its content',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @ApiPropertyOptional({ description: 'Free-goods scheme buy qty (e.g. 9 in "9+1").' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number | null;

  @ApiPropertyOptional({ description: 'Free-goods scheme free qty (e.g. 1 in "9+1").' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number | null;

  @ApiPropertyOptional({
    type: [PriceScaleDto],
    description:
      "The price's quantity breaks, replacing those it has: below the first the unit price applies, and each break's price from its quantity up. At most 20, each at its own quantity",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PriceScaleDto)
  scales?: PriceScaleDto[];

  @ApiPropertyOptional({ description: 'Date the price expires (ISO date); null re-opens the window', nullable: true })
  @IsOptional()
  @IsDateString()
  validTo?: string | null;

  @ApiPropertyOptional({ description: 'MRP this price was agreed against (inventory item MRP id)', nullable: true })
  @IsOptional()
  @IsUUID('7')
  mrpId?: string | null;
}
