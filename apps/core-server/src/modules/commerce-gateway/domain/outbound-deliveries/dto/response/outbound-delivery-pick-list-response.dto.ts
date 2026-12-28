import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OutboundDeliveryPickSerialResponseDto {
  @ApiProperty({ description: 'Serial ID' })
  id: string;

  @ApiProperty({ description: 'Serial number' })
  serialNumber: string;
}

export class OutboundDeliveryPickLocationResponseDto {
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
    type: [OutboundDeliveryPickSerialResponseDto],
  })
  serials: OutboundDeliveryPickSerialResponseDto[];
}

export class OutboundDeliveryPickComponentResponseDto {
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
    type: [OutboundDeliveryPickLocationResponseDto],
  })
  locations: OutboundDeliveryPickLocationResponseDto[];
}

export class OutboundDeliveryPickResponseDto {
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

  @ApiPropertyOptional({
    description: "What its pieces weigh, in the item's stock unit; null when not counted in pieces",
    example: 66.019,
    nullable: true,
  })
  weighedQuantity: number | null;

  @ApiPropertyOptional({ description: 'The unit of the weight', example: 'kg', nullable: true })
  weighedUomSymbol: string | null;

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

  @ApiProperty({ description: 'How much of the pick is packed in packages, in the item’s stock unit', example: 0 })
  packedQuantity: number;

  @ApiPropertyOptional({
    description: 'Name of the zone the stock sits in: the nearest zone location above it, or itself',
    type: String,
    nullable: true,
  })
  zoneName: string | null;

  @ApiPropertyOptional({ description: 'Sort order of that zone, for walking the store', type: Number, nullable: true })
  zoneSortOrder: number | null;

  @ApiProperty({ description: 'Sort order of the location itself, for walking the store' })
  locationSortOrder: number;
}

export class OutboundDeliveryPickLineResponseDto {
  @ApiProperty({ description: 'Delivery line ID' })
  itemId: string;

  @ApiProperty({ description: 'The line’s name' })
  name: string;

  @ApiPropertyOptional({ description: 'Variant code', nullable: true })
  code: string | null;

  @ApiProperty({ description: 'Quantity ordered' })
  quantity: number;

  @ApiProperty({ description: 'How many of the ordered quantity have stock set aside for them' })
  allocatedQuantity: number;

  @ApiProperty({
    description: 'Where to pick the line’s stock from: what is set aside for the order',
    type: [OutboundDeliveryPickResponseDto],
  })
  picks: OutboundDeliveryPickResponseDto[];

  @ApiProperty({
    description: 'The stock items the line needs; empty when its variant has no bill of materials',
    type: [OutboundDeliveryPickComponentResponseDto],
  })
  components: OutboundDeliveryPickComponentResponseDto[];
}

export class OutboundDeliveryPackagingResponseDto extends OutboundDeliveryPickResponseDto {
  @ApiProperty({
    description: 'The other places the packaging item can be taken from',
    type: [OutboundDeliveryPickLocationResponseDto],
  })
  locations: OutboundDeliveryPickLocationResponseDto[];
}

export class DeliveryPackageItemResponseDto {
  @ApiProperty({ description: 'Package item ID' })
  id: string;

  @ApiProperty({ description: 'The allocation the packed stock comes from' })
  allocationId: string;

  @ApiProperty({ description: 'The outbound delivery line the stock is for' })
  deliveryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  name: string;

  @ApiPropertyOptional({ description: 'Inventory item SKU', type: String, nullable: true })
  sku: string | null;

  @ApiPropertyOptional({ description: 'Lot number, for a lot-tracked item', type: String, nullable: true })
  lotNumber: string | null;

  @ApiPropertyOptional({
    description: 'Serial number, for an item tracked by serial number',
    type: String,
    nullable: true,
  })
  serialNumber: string | null;

  @ApiProperty({ description: 'How much is packed, in the item’s stock unit', example: 1 })
  quantity: number;

  @ApiPropertyOptional({ description: 'Symbol of the item’s stock unit', type: String, nullable: true })
  uomSymbol: string | null;

  @ApiPropertyOptional({
    description: "What its pieces weigh, in the item's stock unit; null when not counted in pieces",
    example: 66.019,
    nullable: true,
  })
  weighedQuantity: number | null;

  @ApiPropertyOptional({ description: 'The unit of the weight', example: 'kg', nullable: true })
  weighedUomSymbol: string | null;
}

export class DeliveryPackageMaterialResponseDto {
  @ApiProperty({ description: 'Package material ID' })
  id: string;

  @ApiProperty({ description: 'The packaging inventory item' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  name: string;

  @ApiPropertyOptional({ description: 'Inventory item SKU', type: String, nullable: true })
  sku: string | null;

  @ApiProperty({ description: 'How much the package uses, in the item’s stock unit', example: 1 })
  quantity: number;

  @ApiPropertyOptional({ description: 'Symbol of the item’s stock unit', type: String, nullable: true })
  uomSymbol: string | null;

  @ApiProperty({ description: 'True when the item’s stock unit allows decimal quantities', example: false })
  decimals: number;

  @ApiProperty({ description: 'True when the material came with the package’s packaging type' })
  fromType: boolean;

  @ApiPropertyOptional({
    description: 'The location the most of this material came from; where removing it puts it back by default',
    type: String,
    nullable: true,
  })
  sourceLocationId: string | null;

  @ApiPropertyOptional({ description: 'Name of that location', type: String, nullable: true })
  sourceLocationName: string | null;
}

export class DeliveryPackageResponseDto {
  @ApiProperty({ description: 'Package ID' })
  id: string;

  @ApiProperty({ description: 'The package’s number within the order, from 1', example: 1 })
  sequence: number;

  @ApiProperty({ description: 'The outbound delivery number and the sequence', example: 'DLV-00042-1' })
  label: string;

  @ApiPropertyOptional({
    description: 'The packaging type the package was made from; null for an item in its own packaging',
    type: String,
    nullable: true,
  })
  packagingTypeId: string | null;

  @ApiPropertyOptional({ description: 'Name of that packaging type', type: String, nullable: true })
  packagingTypeName: string | null;

  @ApiPropertyOptional({ description: 'Length in centimetres (cm)', type: Number, nullable: true })
  length: number | null;

  @ApiPropertyOptional({ description: 'Width in centimetres (cm)', type: Number, nullable: true })
  width: number | null;

  @ApiPropertyOptional({ description: 'Height in centimetres (cm)', type: Number, nullable: true })
  height: number | null;

  @ApiPropertyOptional({
    description: 'What the package weighs, in whole grams; set when it is sealed',
    type: Number,
    nullable: true,
  })
  weightGrams: number | null;

  @ApiPropertyOptional({
    description: 'Length × width × height ÷ 5 in grams, rounded up; null without all three sizes',
    type: Number,
    nullable: true,
  })
  volumetricWeightGrams: number | null;

  @ApiPropertyOptional({
    description: 'The greater of the weight and the volumetric weight; null until the weight is set',
    type: Number,
    nullable: true,
  })
  chargedWeightGrams: number | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp the package was sealed; null while it is open',
    type: String,
    nullable: true,
  })
  sealedAt: string | null;

  @ApiPropertyOptional({
    description: 'The shipping location the package waits in for its courier; null until packing is complete',
    type: String,
    nullable: true,
  })
  shippingLocationId: string | null;

  @ApiPropertyOptional({ description: 'Name of that shipping location', type: String, nullable: true })
  shippingLocationName: string | null;

  @ApiProperty({ description: 'The order stock packed in it', type: [DeliveryPackageItemResponseDto] })
  items: DeliveryPackageItemResponseDto[];

  @ApiProperty({ description: 'The packaging material it uses', type: [DeliveryPackageMaterialResponseDto] })
  materials: DeliveryPackageMaterialResponseDto[];
}

export class OutboundDeliveryPickListResponseDto {
  @ApiProperty({ description: 'Delivery ID' })
  deliveryId: string;

  @ApiProperty({ description: 'One entry per order line', type: [OutboundDeliveryPickLineResponseDto] })
  lines: OutboundDeliveryPickLineResponseDto[];

  @ApiProperty({
    description: 'The packaging material held for the order as a whole, outside any package',
    type: [OutboundDeliveryPackagingResponseDto],
  })
  packaging: OutboundDeliveryPackagingResponseDto[];

  @ApiProperty({ description: 'The order’s packages, by sequence', type: [DeliveryPackageResponseDto] })
  packages: DeliveryPackageResponseDto[];
}
