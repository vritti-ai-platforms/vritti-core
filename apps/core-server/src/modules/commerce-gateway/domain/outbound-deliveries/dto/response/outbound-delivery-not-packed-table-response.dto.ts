import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';

export class OutboundDeliveryNotPackedRowResponseDto {
  @ApiProperty({ description: 'Allocation ID of the pick', format: 'uuid' })
  allocationId: string;

  @ApiProperty({ description: 'Order line the pick belongs to', format: 'uuid' })
  deliveryItemId: string;

  @ApiProperty({ description: 'Name of the outbound delivery line', example: 'Whey Protein 1 kg' })
  lineName: string;

  @ApiProperty({ description: 'Inventory item ID of the stock picked', format: 'uuid' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Name of the stock item', example: 'Whey Protein 1 kg — Chocolate' })
  name: string;

  @ApiProperty({ type: String, nullable: true, example: 'WP-1KG-CH' })
  sku: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Symbol of the item’s stock unit', example: 'pc' })
  uomSymbol: string | null;

  @ApiPropertyOptional({
    description: "What its pieces weigh, in the item's stock unit; null when not counted in pieces",
    example: 66.019,
    nullable: true,
  })
  weighedQuantity: number | null;

  @ApiPropertyOptional({ description: 'The unit of the weight', example: 'kg', nullable: true })
  weighedUomSymbol: string | null;

  @ApiProperty({ description: 'Name of the location the stock is picked from', example: 'Bin A-01' })
  locationName: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Full path of the location',
    example: 'Main Store / Rack A / Bin A-01',
  })
  locationPath: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Zone the location is in', example: 'Main Store' })
  zoneName: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'LOT-2026-11' })
  lotNumber: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Serial ID of a serial-tracked pick', format: 'uuid' })
  serialId: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'SN-000123' })
  serialNumber: string | null;

  @ApiProperty({ description: 'Quantity of the pick', example: 3 })
  quantity: number;

  @ApiProperty({ description: 'How much of the pick is already in packages; 0 when none', example: 2 })
  packedQuantity: number;

  @ApiProperty({ description: 'How much of the pick is still to pack', example: 1 })
  leftQuantity: number;
}

export class OutboundDeliveryNotPackedTableResponseDto extends TableResponseDto<OutboundDeliveryNotPackedRowResponseDto> {
  @ApiProperty({ type: [OutboundDeliveryNotPackedRowResponseDto] })
  declare result: OutboundDeliveryNotPackedRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
