import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

// One quantity break of a quoted price: ordering at least this much of the line's unit brings the unit price to this
export class SupplierQuotationItemScaleDto {
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  fromQty: number;

  @IsCurrency()
  unitPrice: CurrencyAmountDto;
}

export class SupplierQuotationItemFieldsDto {
  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierItemCode?: string | null;

  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  // Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number | null;

  // The quoted price's quantity breaks, replacing those the line has; none when left out
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => SupplierQuotationItemScaleDto)
  scales?: SupplierQuotationItemScaleDto[];
}
