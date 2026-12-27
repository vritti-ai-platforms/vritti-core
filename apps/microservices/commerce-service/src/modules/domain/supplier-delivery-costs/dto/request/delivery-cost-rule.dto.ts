import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Max,
  ValidateNested,
} from 'class-validator';
import {
  type CostDistributionMethod,
  CostDistributionMethodValues,
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  MAX_DELIVERY_COST_SCALES,
} from '@/db/schema';
import { DeliveryCostScaleDto } from './delivery-cost-scale.dto';

// How a delivery cost is charged: an amount, an amount per quantity of a unit, or a percentage of the goods; a fixed
// amount either on each line or once for the whole order, shared over its lines
export class DeliveryCostRuleDto {
  @IsIn(Object.values(DeliveryCostCalculationValues))
  calculation: DeliveryCostCalculation;

  @IsOptional()
  @IsBoolean()
  wholeOrder?: boolean;

  @IsOptional()
  @IsIn(Object.values(CostDistributionMethodValues))
  distribution?: CostDistributionMethod;

  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  percent?: number;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @IsOptional()
  @IsUUID('7')
  payeeSupplierId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_DELIVERY_COST_SCALES)
  @ValidateNested({ each: true })
  @Type(() => DeliveryCostScaleDto)
  scales?: DeliveryCostScaleDto[];
}
