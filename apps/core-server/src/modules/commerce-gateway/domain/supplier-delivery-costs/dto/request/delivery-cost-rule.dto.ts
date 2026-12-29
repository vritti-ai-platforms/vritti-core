import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  type DeliveryCostDistribution,
  DeliveryCostDistributionValues,
  MAX_DELIVERY_COST_SCALES,
} from '../../delivery-cost-values';
import { DeliveryCostScaleDto } from './delivery-cost-scale.dto';

export class DeliveryCostRuleDto {
  @ApiProperty({
    description:
      'How the cost is charged: a fixed amount, an amount per quantity of a unit, per gross weight, per net weight or per volume, or a percentage of the goods',
    enum: Object.values(DeliveryCostCalculationValues),
  })
  @IsIn(Object.values(DeliveryCostCalculationValues))
  calculation: DeliveryCostCalculation;

  @ApiPropertyOptional({
    description: 'A fixed amount charged once for the whole order and shared over its lines, instead of on each line',
  })
  @IsOptional()
  @IsBoolean()
  wholeOrder?: boolean;

  @ApiPropertyOptional({
    description: 'How a whole-order amount is shared over the lines; by value unless given',
    enum: Object.values(DeliveryCostDistributionValues),
  })
  @IsOptional()
  @IsIn(Object.values(DeliveryCostDistributionValues))
  distribution?: DeliveryCostDistribution;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The fixed amount, or the amount per one of the unit' })
  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'The percentage of the goods value', example: 3 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  percent?: number;

  @ApiPropertyOptional({
    description:
      'The unit an amount per quantity, weight or volume is charged per, e.g. kilogram; a unit of weight or volume for those',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({
    description:
      'Who bills the cost when it is not the supplier of the goods: a carrier for freight, a customs agent for customs',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  payeeSupplierId?: string | null;

  @ApiPropertyOptional({
    type: () => [DeliveryCostScaleDto],
    description: "The cost's breaks, replacing those it has; none when empty",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_DELIVERY_COST_SCALES)
  @ValidateNested({ each: true })
  @Type(() => DeliveryCostScaleDto)
  scales?: DeliveryCostScaleDto[];
}
