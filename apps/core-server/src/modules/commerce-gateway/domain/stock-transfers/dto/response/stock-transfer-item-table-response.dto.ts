import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';

export class StockTransferItemRowResponseDto {
  @ApiProperty({ description: 'Transfer item ID' })
  id: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name', example: 'Paracetamol 500mg' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Inventory item SKU', example: 'para-500' })
  sku: string;

  @ApiProperty({ description: 'Unit it was requested in' })
  uomId: string;

  @ApiProperty({ example: 'box' })
  uomSymbol: string;

  @ApiProperty({ description: "The item's stock unit", example: 'tab' })
  stockUomSymbol: string;

  @ApiProperty({ description: 'Quantity requested, in uomId', example: 10 })
  unitQty: number;

  @ApiProperty({ description: 'Quantity requested, in the stock unit; every quantity below is too', example: 100 })
  stockQty: number;

  @ApiProperty({ example: 60 })
  issuedQty: number;

  @ApiProperty({ example: 20 })
  inTransitQty: number;

  @ApiProperty({ example: 38 })
  receivedQty: number;

  @ApiProperty({ example: 2 })
  writtenOffQty: number;

  @ApiProperty({ example: 0 })
  cancelledQty: number;

  @ApiProperty({ description: 'Requested less cancelled less issued', example: 40 })
  remainingQty: number;

  @ApiProperty({ description: 'Needed-by date (YYYY-MM-DD)', type: String, nullable: true })
  neededBy: string | null;

  @ApiProperty({ description: 'Why the remainder was cancelled', type: String, nullable: true })
  cancelReason: string | null;

  @ApiProperty({
    description:
      'The purchase item allocation a release put the item on the transfer for, changed only on its purchase; null when added by hand',
    type: String,
    nullable: true,
    format: 'uuid',
  })
  purchaseItemAllocationId: string | null;
}

export class StockTransferItemTableResponseDto extends TableResponseDto<StockTransferItemRowResponseDto> {
  @ApiProperty({ type: [StockTransferItemRowResponseDto] })
  declare result: StockTransferItemRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
