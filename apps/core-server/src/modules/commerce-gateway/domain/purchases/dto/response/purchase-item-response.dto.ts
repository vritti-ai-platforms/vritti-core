import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PURCHASE_ITEM_SOURCES, type PurchaseItemSource } from '../../constants/purchase.constants';

export class PurchaseItemResponseDto {
  @ApiProperty({ description: 'Purchase item ID' })
  id: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Site the item is bought for' })
  siteId: string;

  @ApiProperty({ description: 'Purchasing group (desk) the item goes to', format: 'uuid' })
  purchasingGroupId: string;

  @ApiProperty({
    description: "Whether the caller buys for the item's purchasing group and so may act on it; others' are read-only",
  })
  isCallersGroup: boolean;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Inventory item code' })
  inventoryItemCode: string;

  @ApiProperty({ description: "Symbol of the item's primary unit" })
  primaryUomSymbol: string;

  @ApiProperty({ description: "Quantity needed, in the item's primary unit" })
  primaryQty: number;

  @ApiProperty({
    description:
      "What the item's allocations cover, in the item's primary unit: what is paid for and the free goods their schemes bring",
  })
  allocatedPrimaryQty: number;

  @ApiProperty({ description: 'Where the item came from', enum: PURCHASE_ITEM_SOURCES })
  source: PurchaseItemSource;

  @ApiPropertyOptional({ description: 'Record the item came from', type: String, nullable: true })
  sourceId: string | null;

  @ApiPropertyOptional({ description: 'Date the item is needed by (YYYY-MM-DD)', type: String, nullable: true })
  neededBy: string | null;

  @ApiPropertyOptional({
    description: "Day the supplier is ordered (YYYY-MM-DD); the item's new allocations take it",
    type: String,
    nullable: true,
  })
  defaultOrderDate: string | null;

  @ApiPropertyOptional({ description: 'Notes', type: String, nullable: true })
  notes: string | null;

  @ApiProperty({
    description:
      "What the item's released allocations cover, in the item's primary unit; releasedAt is set once they cover it all and none is left to release",
  })
  releasedPrimaryQty: number;

  @ApiPropertyOptional({
    description:
      'When the item was released in full (its last allocation released, all of it covered); null while any of it is not',
    type: String,
    nullable: true,
  })
  releasedAt: string | null;

  @ApiPropertyOptional({ description: 'User who released its last allocation', type: String, nullable: true })
  releasedBy: string | null;
}
