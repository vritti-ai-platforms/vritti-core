import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PriceScaleDto } from '../../../supplier-item-prices/dto/request/price-scale.dto';

export class SupplierQuotationItemFieldsDto {
  @Trim()
  @ApiPropertyOptional({
    description:
      "Supplier's code for the item; used when posting creates the supplier item. Refused while the organization doesn't let the purchasing organization add supplier items; leave it out to keep the line's code",
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierItemCode?: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: "Quoted price in the supplier item's unit and currency" })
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

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      "MRP printed on the pack, in the line's unit and the quotation's currency; posting records it on the item's MRPs when new. While the organization doesn't let the purchasing organization record MRPs, it must be one the item has",
    nullable: true,
  })
  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'Scheme: quantity bought for the free quantity', example: 10, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number | null;

  @ApiPropertyOptional({ description: 'Scheme: free quantity per bought block', example: 1, nullable: true })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number | null;

  @ApiPropertyOptional({
    type: [PriceScaleDto],
    description:
      "The quoted price's quantity breaks, replacing those the line has: below the first the unit price applies, and each break's price from its quantity up, in the line's unit. Posting the quotation gives them to the price it writes",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PriceScaleDto)
  scales?: PriceScaleDto[];
}
