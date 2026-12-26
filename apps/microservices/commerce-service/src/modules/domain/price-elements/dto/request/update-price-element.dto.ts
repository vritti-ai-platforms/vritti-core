import { Trim } from '@vritti/api-sdk/decorators';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { type PriceScaleBasis, PriceScaleBasisValues, type PriceScaleType, PriceScaleTypeValues } from '@/db/schema';

export class UpdatePriceElementDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsIn(Object.values(PriceScaleBasisValues))
  scaleBasis: PriceScaleBasis;

  @IsOptional()
  @IsIn(Object.values(PriceScaleTypeValues))
  scaleType?: PriceScaleType;

  @IsOptional()
  @IsUUID('7')
  priceSearchSequenceId?: string;
}
