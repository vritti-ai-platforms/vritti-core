import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import {
  type PriceCalculation,
  PriceCalculationValues,
  type PriceElementKind,
  PriceElementKindValues,
  type PriceElementSource,
  PriceElementSourceValues,
  type PriceScaleBasis,
  PriceScaleBasisValues,
  type PriceScaleType,
  PriceScaleTypeValues,
} from '@/db/schema';

export class CreatePriceElementDto {
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @IsIn(Object.values(PriceElementKindValues))
  kind: PriceElementKind;

  @IsIn(Object.values(PriceElementSourceValues))
  source: PriceElementSource;

  @IsIn(Object.values(PriceCalculationValues))
  calculation: PriceCalculation;

  @IsIn(Object.values(PriceScaleBasisValues))
  scaleBasis: PriceScaleBasis;

  @IsOptional()
  @IsIn(Object.values(PriceScaleTypeValues))
  scaleType?: PriceScaleType;

  @IsOptional()
  @IsUUID('7')
  priceSearchSequenceId?: string;
}
