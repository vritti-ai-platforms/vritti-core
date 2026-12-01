import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrderPickSerialResponseDto {
  @ApiProperty({ description: 'Serial ID' })
  id: string;

  @ApiProperty({ description: 'Serial number' })
  serialNumber: string;
}

export class OrderPickLocationResponseDto {
  @ApiProperty({ description: 'The quant the stock sits in' })
  quantId: string;

  @ApiProperty({ description: 'Location name' })
  locationName: string;

  @ApiPropertyOptional({
    description: 'The location’s full path',
    example: 'Main Store › Rack A › Shelf 2',
    nullable: true,
  })
  locationPath: string | null;

  @ApiPropertyOptional({ description: 'Lot number, for a lot-tracked item', nullable: true })
  lotNumber: string | null;

  @ApiPropertyOptional({ description: 'ISO expiry date of the lot', nullable: true })
  expiryDate: string | null;

  @ApiProperty({ description: 'On hand less reserved, in the item’s stock unit' })
  availableQuantity: number;

  @ApiProperty({
    description: 'The units free to pick here, for an item tracked by serial number; empty otherwise',
    type: [OrderPickSerialResponseDto],
  })
  serials: OrderPickSerialResponseDto[];
}

export class OrderPickComponentResponseDto {
  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  name: string;

  @ApiPropertyOptional({ description: 'Inventory item SKU', nullable: true })
  sku: string | null;

  @ApiPropertyOptional({
    description: 'How much the line needs in the item’s stock unit; null when the bill’s unit has no conversion',
    nullable: true,
  })
  requiredQuantity: number | null;

  @ApiPropertyOptional({ description: 'Symbol of the item’s stock unit', nullable: true })
  uomSymbol: string | null;

  @ApiPropertyOptional({ description: 'Weight of one stock unit in grams', nullable: true })
  weight: number | null;

  @ApiProperty({
    description: 'Where to pick it, in the order the item’s pick strategy takes stock',
    type: [OrderPickLocationResponseDto],
  })
  locations: OrderPickLocationResponseDto[];
}

export class OrderPickResponseDto {
  @ApiProperty({ description: 'The allocation this pick reads from' })
  allocationId: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  name: string;

  @ApiPropertyOptional({ description: 'Inventory item SKU', nullable: true })
  sku: string | null;

  @ApiProperty({ description: 'How much to pick, in the item’s stock unit' })
  quantity: number;

  @ApiPropertyOptional({ description: 'Symbol of the item’s stock unit', nullable: true })
  uomSymbol: string | null;

  @ApiProperty({ description: 'The quant the stock sits in' })
  quantId: string;

  @ApiProperty({ description: 'Location name' })
  locationName: string;

  @ApiPropertyOptional({
    description: 'The location’s full path',
    example: 'Main Store › Rack A › Shelf 2',
    nullable: true,
  })
  locationPath: string | null;

  @ApiPropertyOptional({ description: 'Lot number, for a lot-tracked item', nullable: true })
  lotNumber: string | null;

  @ApiPropertyOptional({ description: 'ISO expiry date of the lot', nullable: true })
  expiryDate: string | null;

  @ApiPropertyOptional({ description: 'The unit to pick, for an item tracked by serial number', nullable: true })
  serialId: string | null;

  @ApiPropertyOptional({ description: 'Serial number of the unit to pick', nullable: true })
  serialNumber: string | null;

  @ApiPropertyOptional({
    description:
      'ISO timestamp the stock was packed to go; from then the location is where it waits. Null while it is on the shelf',
    nullable: true,
  })
  packedAt: string | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp the stock left the store and was taken out of stock; null until then',
    nullable: true,
  })
  issuedAt: string | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp the picked stock was checked against this pick; null until then',
    nullable: true,
  })
  verifiedAt: string | null;
}

export class OrderPickLineResponseDto {
  @ApiProperty({ description: 'Order item ID' })
  itemId: string;

  @ApiProperty({ description: 'The line’s name as it read when the order was placed' })
  name: string;

  @ApiPropertyOptional({ description: 'Variant code', nullable: true })
  code: string | null;

  @ApiProperty({ description: 'Quantity ordered' })
  quantity: number;

  @ApiProperty({ description: 'How many of the ordered quantity have stock set aside for them' })
  allocatedQuantity: number;

  @ApiProperty({
    description: 'Where to pick the line’s stock from: what is set aside for the order',
    type: [OrderPickResponseDto],
  })
  picks: OrderPickResponseDto[];

  @ApiProperty({
    description: 'The stock items the line needs; empty when its variant has no bill of materials',
    type: [OrderPickComponentResponseDto],
  })
  components: OrderPickComponentResponseDto[];
}

export class OrderPackagingResponseDto extends OrderPickResponseDto {
  @ApiProperty({
    description: 'The other places the packaging item can be taken from',
    type: [OrderPickLocationResponseDto],
  })
  locations: OrderPickLocationResponseDto[];
}

export class OrderPickListResponseDto {
  @ApiProperty({ description: 'Order ID' })
  orderId: string;

  @ApiProperty({ description: 'One entry per order line', type: [OrderPickLineResponseDto] })
  lines: OrderPickLineResponseDto[];

  @ApiProperty({
    description: 'The packaging material the order goes out in, added by whoever packs',
    type: [OrderPackagingResponseDto],
  })
  packaging: OrderPackagingResponseDto[];
}
