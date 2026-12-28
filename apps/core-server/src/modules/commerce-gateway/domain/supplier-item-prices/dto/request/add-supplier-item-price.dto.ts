import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PriceScaleDto } from './price-scale.dto';

export class AddSupplierItemPriceDto {
  @ApiPropertyOptional({
    description: 'Site of the purchasing organization the price is for; omitted, it is the price every site of it pays',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  siteId?: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Unit price for this validity window' })
  @IsNotEmpty()
  @IsCurrency()
  unitPrice: CurrencyAmountDto;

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
  schemeBuyQty?: number;

  @ApiPropertyOptional({ description: 'Free-goods scheme free qty (e.g. 1 in "9+1").' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number;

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

  @ApiProperty({ description: 'Date the price becomes valid (ISO date)', example: '2026-08-01' })
  @IsDateString()
  @IsNotEmpty()
  validFrom: string;

  @ApiPropertyOptional({ description: 'Date the price expires (ISO date); open-ended when omitted', nullable: true })
  @IsOptional()
  @IsDateString()
  validTo?: string | null;

  @ApiPropertyOptional({ description: 'MRP this price was agreed against (inventory item MRP id)', nullable: true })
  @IsOptional()
  @IsUUID('7')
  mrpId?: string | null;

  @ApiPropertyOptional({ description: 'Why the price was set or changed', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}
