import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PurchaseOrderScheduleLineResponseDto {
  @ApiProperty({ description: 'Schedule line ID' })
  id: string;

  @ApiPropertyOptional({
    description: 'Purchase allocation the schedule line orders; null for a line added on the PO by hand',
    type: String,
    nullable: true,
  })
  purchaseItemAllocationId: string | null;

  @ApiPropertyOptional({ description: 'Purchase the schedule line orders for', type: String, nullable: true })
  purchaseId: string | null;

  @ApiPropertyOptional({
    description: 'Number of that purchase',
    type: String,
    nullable: true,
    example: 'PUR-202611-0001',
  })
  purchaseNumber: string | null;

  @ApiPropertyOptional({
    description: "Date the purchase's item is needed by (YYYY-MM-DD)",
    type: String,
    nullable: true,
  })
  neededBy: string | null;

  @ApiProperty({ description: 'Date the schedule line is due (YYYY-MM-DD)' })
  deliveryDate: string;

  @ApiProperty({ description: "Quantity in the PO line's unit" })
  uomQty: number;

  @ApiProperty({ description: "Quantity in the item's primary unit" })
  primaryUomQty: number;

  @ApiProperty({ description: 'Quantity cancelled, in the primary unit' })
  cancelledPrimaryQty: number;

  @ApiProperty({ description: 'Quantity still due (quantity less cancelled), in the primary unit' })
  duePrimaryQty: number;

  @ApiProperty({
    description:
      "Of the line's receipts, what fills this schedule line (earliest delivery date first), in primary units",
  })
  receivedPrimaryQty: number;

  @ApiProperty({
    description:
      "Of the line's invoicing, what fills this schedule line (earliest delivery date first), in primary units",
  })
  invoicedPrimaryQty: number;
}
