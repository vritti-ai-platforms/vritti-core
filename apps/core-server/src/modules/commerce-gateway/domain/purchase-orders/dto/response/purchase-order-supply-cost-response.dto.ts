import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class PurchaseOrderLineCostAmountsResponseDto {
  @ApiProperty({ type: () => CurrencyAmountDto, description: "What one of the line's units costs the supplying site" })
  unitCost: CurrencyAmountDto;

  @ApiProperty({ type: () => CurrencyAmountDto, description: 'What everything the line orders costs it' })
  totalCost: CurrencyAmountDto;
}

export class PurchaseOrderLineCostResponseDto {
  @ApiProperty({ description: 'Purchase order line ID' })
  purchaseOrderItemId: string;

  @ApiProperty({
    type: () => PurchaseOrderLineCostAmountsResponseDto,
    description: 'Null while the supplying site has not valued the item',
    nullable: true,
  })
  cost: PurchaseOrderLineCostAmountsResponseDto | null;
}

export class PurchaseOrderOwnPricesResponseDto {
  @ApiProperty({
    description:
      "PRICED when the order's own prices stand: an outside supplier, or a site of ours an invoice follows from",
    enum: ['PRICED'],
  })
  kind: 'PRICED';
}

export class PurchaseOrderCostNotShownResponseDto {
  @ApiProperty({
    description: 'NOT_SHOWN when no invoice follows and the workspace may not read what the goods cost',
    enum: ['NOT_SHOWN'],
  })
  kind: 'NOT_SHOWN';
}

export class PurchaseOrderTransferCostResponseDto {
  @ApiProperty({
    description: 'COST when no invoice follows, so the goods move at what the supplying site values them at',
    enum: ['COST'],
  })
  kind: 'COST';

  @ApiProperty({ type: [PurchaseOrderLineCostResponseDto], description: 'What each line costs at that value today' })
  lines: PurchaseOrderLineCostResponseDto[];

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: 'What the order costs in all; null while any line has no cost',
    nullable: true,
  })
  totalCost: CurrencyAmountDto | null;
}

export class PurchaseOrderTransferTotalResponseDto {
  @ApiProperty({
    description: 'COST when no invoice follows, so the goods move at what the supplying site values them at',
    enum: ['COST'],
  })
  kind: 'COST';

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: 'What the order costs in all at that value today; null while any line has no cost',
    nullable: true,
  })
  totalCost: CurrencyAmountDto | null;
}

export type PurchaseOrderSupplyTotalResponseDto =
  | PurchaseOrderOwnPricesResponseDto
  | PurchaseOrderCostNotShownResponseDto
  | PurchaseOrderTransferTotalResponseDto;

export type PurchaseOrderSupplyCostResponseDto =
  | PurchaseOrderOwnPricesResponseDto
  | PurchaseOrderCostNotShownResponseDto
  | PurchaseOrderTransferCostResponseDto;
