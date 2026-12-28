import { ApiProperty } from '@nestjs/swagger';

export class PackagingTypeItemResponseDto {
  @ApiProperty({ description: 'Packaging type item ID' })
  id: string;

  @ApiProperty({ description: 'Inventory item one package of this type uses' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name', example: 'Corrugated box 30x20x10' })
  inventoryItemName: string;

  @ApiProperty({ description: 'Inventory item SKU', example: 'PKG-BOX-S' })
  inventoryItemSku: string;

  @ApiProperty({ description: 'Symbol of the item’s stock unit', example: 'pcs' })
  uomSymbol: string;

  @ApiProperty({ description: 'How many decimals a quantity in the stock unit may have', example: 0 })
  uomDecimals: number;

  @ApiProperty({ description: 'How much of the item one package uses, in its stock unit', example: 1 })
  quantity: number;
}

export class PackagingTypeResponseDto {
  @ApiProperty({ description: 'Packaging type ID' })
  id: string;

  @ApiProperty({ description: 'Unique code within the organization', example: 'box-small' })
  code: string;

  @ApiProperty({ description: 'Display name', example: 'Small box' })
  name: string;

  @ApiProperty({ description: 'Length in centimetres (cm)', example: 30 })
  length: number;

  @ApiProperty({ description: 'Width in centimetres (cm)', example: 20 })
  width: number;

  @ApiProperty({ description: 'Height in centimetres (cm)', example: 10 })
  height: number;

  @ApiProperty({ description: 'Whether the packaging type can be chosen for new packages' })
  isActive: boolean;

  @ApiProperty({ description: 'Number of items one package of this type uses' })
  itemCount: number;

  @ApiProperty({
    description: 'Items one package of this type uses; empty in the table, where they are not loaded',
    type: [PackagingTypeItemResponseDto],
  })
  items: PackagingTypeItemResponseDto[];

  @ApiProperty({ description: 'When the packaging type was created' })
  createdAt: string;

  @ApiProperty({ description: 'When the packaging type was last updated' })
  updatedAt: string;
}
