import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { MAX_PRICE_SCALES } from '../../services/price-scales';
import { PriceScaleDto } from './price-scale.dto';

export class AddSupplierItemPriceDto {
  @IsUUID('7')
  supplierItemId: string;

  @IsOptional()
  @IsUUID('7')
  siteId?: string | null;

  @IsCurrency()
  unitPrice: CurrencyAmountDto;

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

  @IsDateString()
  validFrom: string;

  @IsOptional()
  @IsDateString()
  validTo?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string | null;
}
