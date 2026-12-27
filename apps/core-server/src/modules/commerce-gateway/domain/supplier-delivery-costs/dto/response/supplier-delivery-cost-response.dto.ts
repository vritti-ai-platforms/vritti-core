import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
  type DeliveryCostDistribution,
  DeliveryCostDistributionValues,
} from '../../delivery-cost-values';

export class DeliveryCostScaleResponseDto {
  @ApiPropertyOptional({ description: "The quantity of the cost's unit the break starts at", nullable: true })
  fromQuantity: number | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The goods value the break starts at', nullable: true })
  fromValue: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The amount charged from the break up', nullable: true })
  amount: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'The percentage charged from the break up', nullable: true })
  percent: number | null;
}

export class SupplierDeliveryCostResponseDto {
  @ApiProperty({ description: 'Delivery cost ID' })
  id: string;

  @ApiProperty({ description: 'Supplier the cost is agreed with' })
  supplierId: string;

  @ApiPropertyOptional({ description: 'The supplier item the cost is for; null = everything ordered', nullable: true })
  supplierItemId: string | null;

  @ApiPropertyOptional({ description: 'Name of that item', nullable: true })
  itemName: string | null;

  @ApiPropertyOptional({ description: 'Unit the supplier sells that item in', nullable: true })
  itemUomSymbol: string | null;

  @ApiProperty({ enum: Object.values(DeliveryCostCategoryValues) })
  category: DeliveryCostCategory;

  @ApiProperty({ enum: Object.values(DeliveryCostCalculationValues) })
  calculation: DeliveryCostCalculation;

  @ApiProperty({ description: 'Whether a fixed amount is charged once for the whole order' })
  wholeOrder: boolean;

  @ApiPropertyOptional({ enum: Object.values(DeliveryCostDistributionValues), nullable: true })
  distribution: DeliveryCostDistribution | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  amount: CurrencyAmountDto | null;

  @ApiPropertyOptional({ nullable: true })
  percent: number | null;

  @ApiPropertyOptional({ description: 'Unit an amount per quantity, weight or volume is charged per', nullable: true })
  uomId: string | null;

  @ApiPropertyOptional({ nullable: true })
  uomSymbol: string | null;

  @ApiProperty({ description: 'The order currency the cost applies to' })
  currencyCode: string;

  @ApiPropertyOptional({ description: 'Who is paid when not the supplier of the goods', nullable: true })
  payeeSupplierId: string | null;

  @ApiPropertyOptional({ nullable: true })
  payeeSupplierName: string | null;

  @ApiProperty({ description: 'First day the cost applies (ISO date)' })
  validFrom: string;

  @ApiPropertyOptional({ description: 'Last day the cost applies (ISO date); null = open-ended', nullable: true })
  validTo: string | null;

  @ApiProperty({ type: () => [DeliveryCostScaleResponseDto], description: 'Breaks, lowest first' })
  scales: DeliveryCostScaleResponseDto[];

  @ApiProperty({ description: 'Whether the cost applies today' })
  isInForce: boolean;
}

export class SupplierDeliveryCostTableResponseDto extends TableResponseDto<SupplierDeliveryCostResponseDto> {
  @ApiProperty({ type: [SupplierDeliveryCostResponseDto] })
  declare result: SupplierDeliveryCostResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
