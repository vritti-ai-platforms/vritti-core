import {
  type DeliveryCostCalculation,
  DeliveryCostCalculationValues,
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
  type DeliveryCostDistribution,
  DeliveryCostDistributionValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

// What an item is missing for a cost charged by weight, volume or a unit to be worked out
export const MissingCostBasisValues = {
  WEIGHT: 'WEIGHT',
  NET_WEIGHT: 'NET_WEIGHT',
  VOLUME: 'VOLUME',
  CONVERSION: 'CONVERSION',
} as const;

export type MissingCostBasis = (typeof MissingCostBasisValues)[keyof typeof MissingCostBasisValues];

export class MissingDeliveryCostBasisResponseDto {
  @ApiProperty()
  inventoryItemId: string;

  @ApiProperty()
  itemName: string;

  @ApiProperty({
    description: "What the item has none of: a weight, a net weight, a volume, or a conversion to the cost's unit",
    enum: Object.values(MissingCostBasisValues),
  })
  basis: MissingCostBasis;

  @ApiProperty({ description: "The cost's unit, where the item has no conversion to it", type: String, nullable: true })
  uomSymbol: string | null;

  @ApiProperty({ description: 'Whether it was added since, so the costs only have to be worked out again' })
  isNowKnown: boolean;
}

export class DeliveryCostLineShareResponseDto {
  @ApiProperty({ description: 'The order line' })
  purchaseOrderItemId: string;

  @ApiProperty({ description: "The line's item" })
  itemName: string;

  @ApiPropertyOptional({
    description:
      "The line's quantity in the cost's unit, for a cost charged per quantity, weight or volume; null for any other cost, and where the item can't be counted or measured in that unit yet",
    nullable: true,
  })
  basisQuantity: number | null;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: "What the line takes of the cost; null while its quantity can't be worked out",
    nullable: true,
  })
  value: CurrencyAmountDto | null;
}

export class DeliveryCostReceiptResponseDto {
  @ApiProperty({ description: 'ID of what the goods receipt took of the cost' })
  id: string;

  @ApiProperty({ description: 'The goods receipt' })
  grNumber: string;

  @ApiProperty({ description: 'The item received' })
  itemName: string;

  @ApiProperty({ description: 'The supplier it is owed to' })
  payeeSupplierId: string;

  @ApiProperty()
  payeeSupplierName: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What the receipt took, added to the stock value and owed' })
  value: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'The part of it invoices have settled' })
  invoicedValue: CurrencyAmountDto;
}

export class PurchaseOrderDeliveryCostResponseDto {
  @ApiProperty({ description: 'Delivery cost ID' })
  id: string;

  @ApiPropertyOptional({
    description: 'The line the cost is for; null when it is for every line that has none of its own',
    nullable: true,
  })
  purchaseOrderItemId: string | null;

  @ApiPropertyOptional({ description: "That line's item", nullable: true })
  itemName: string | null;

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

  @ApiPropertyOptional({ nullable: true })
  uomId: string | null;

  @ApiPropertyOptional({ nullable: true })
  uomSymbol: string | null;

  @ApiProperty({ description: 'The supplier who is paid the cost' })
  payeeSupplierId: string;

  @ApiProperty()
  payeeSupplierName: string;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'The currency it was agreed in while the order has no rate from it; it charges nothing until one is set',
  })
  pendingRateCurrencyCode: string | null;

  @ApiProperty({ description: "Whether the cost came from the supplier's terms" })
  fromSupplierTerms: boolean;

  @ApiProperty({ description: 'Whether it was entered or changed on the order, and so no longer follows those terms' })
  isChanged: boolean;

  @ApiProperty({
    type: CurrencyAmountDto,
    description:
      "What the cost comes to on the order; null while a line's quantity can't be worked out or the order has no rate from its currency",
    nullable: true,
  })
  value: CurrencyAmountDto | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What goods receipts have taken of it' })
  receivedValue: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What invoices have settled of that' })
  invoicedValue: CurrencyAmountDto;

  @ApiProperty({ type: () => [DeliveryCostLineShareResponseDto] })
  lines: DeliveryCostLineShareResponseDto[];

  @ApiProperty({ type: () => [DeliveryCostReceiptResponseDto] })
  receipts: DeliveryCostReceiptResponseDto[];
}

export class PurchaseOrderDeliveryCostsResponseDto {
  @ApiProperty({ type: CurrencyAmountDto, description: "The order's goods" })
  goodsAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Null while a freight cost is not known', nullable: true })
  freightAmount: CurrencyAmountDto | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Null while an insurance cost is not known', nullable: true })
  insuranceAmount: CurrencyAmountDto | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Null while a customs cost is not known', nullable: true })
  customsAmount: CurrencyAmountDto | null;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: 'Goods, freight, insurance and customs together; null while one of them is not known',
    nullable: true,
  })
  totalAmount: CurrencyAmountDto | null;

  @ApiProperty({
    type: () => [MissingDeliveryCostBasisResponseDto],
    description: 'What the costs are missing to be worked out; the order cannot be sent or confirmed until it is empty',
  })
  missing: MissingDeliveryCostBasisResponseDto[];

  @ApiProperty({ type: () => [PurchaseOrderDeliveryCostResponseDto] })
  costs: PurchaseOrderDeliveryCostResponseDto[];
}
