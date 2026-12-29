import {
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
  type DeliveryCostDistribution,
  DeliveryCostDistributionValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsPositive, IsUUID, Max } from 'class-validator';

export class UpdatePurchaseOrderDeliveryCostDto {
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

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: "The fixed amount, or the amount per one of the unit, in the order's currency",
  })
  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'The percentage of the goods value', example: 3 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @IsPositive()
  @Max(100)
  percent?: number;

  @ApiPropertyOptional({ description: 'The unit an amount per quantity is charged per', format: 'uuid' })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({
    description:
      "Who bills the cost: the order's supplier unless given, else a carrier for freight or a customs agent for customs",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  payeeSupplierId?: string;
}

export class AddPurchaseOrderDeliveryCostDto extends UpdatePurchaseOrderDeliveryCostDto {
  @ApiPropertyOptional({
    description: 'The line the cost is for; without it the cost is for every line that has none of its own',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  purchaseOrderItemId?: string | null;

  @ApiProperty({ description: 'What the cost is for', enum: Object.values(DeliveryCostCategoryValues) })
  @IsIn(Object.values(DeliveryCostCategoryValues))
  category: DeliveryCostCategory;
}

export class SetDeliveryCostReceiptPayeeDto {
  @ApiProperty({
    description:
      "Who bills what the goods receipt took: the order's supplier, a carrier for freight or a customs agent for customs",
    format: 'uuid',
  })
  @IsUUID('7')
  payeeSupplierId: string;
}
