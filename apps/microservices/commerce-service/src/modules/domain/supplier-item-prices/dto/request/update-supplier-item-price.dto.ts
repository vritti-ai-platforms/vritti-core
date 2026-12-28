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
import { MAX_PRICE_SCALES } from '../../services/price-scales';
import { PriceScaleDto } from './price-scale.dto';

export class UpdateSupplierItemPriceDto {
  @IsUUID('7')
  id: string;

  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto;

  // Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @IsOptional()
  @IsUUID('7')
  mrpId?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number | null;

  // The price's quantity breaks, replacing those it has; none when empty
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_PRICE_SCALES)
  @ValidateNested({ each: true })
  @Type(() => PriceScaleDto)
  scales?: PriceScaleDto[];

  @IsOptional()
  @IsDateString()
  validTo?: string | null;
}
