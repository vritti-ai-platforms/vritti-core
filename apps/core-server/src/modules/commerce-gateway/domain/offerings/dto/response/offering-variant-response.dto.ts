import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class OfferingVariantValueRefResponseDto {
  @ApiProperty() propertyId: string;
  @ApiProperty() propertyName: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: "VALUE_LIST: the entry of the organization's list; null for every other type",
  })
  valueId: string | null;
  @ApiProperty({ description: 'The value as shown', example: '250 g' }) value: string;
  @ApiProperty({ type: String, nullable: true, description: "VALUE_LIST: the entry's code" }) valueCode: string | null;
}

export class OfferingBomLineResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() variantId: string;
  @ApiProperty() inventoryItemId: string;
  @ApiProperty() inventoryItemName: string;
  @ApiProperty() inventoryItemSku: string;
  @ApiProperty() quantity: number;
  @ApiProperty() uomId: string;
  @ApiProperty() uomName: string;
  @ApiProperty() sortOrder: number;
}

export class OfferingVariantResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() offeringId: string;
  @ApiProperty({
    description: 'Derived from the offering code and value codes; never edited',
    example: 'tshirt-classic-m-red',
  })
  code: string;
  @ApiPropertyOptional({ nullable: true, description: 'Manufacturer part number or GTIN — the stable identifier' })
  externalSku: string | null;
  @ApiProperty() name: string;
  @ApiProperty() salesUomId: string;
  @ApiProperty() salesUomName: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() isOfferingActive: boolean;
  @ApiProperty({ type: [OfferingVariantValueRefResponseDto] }) values: OfferingVariantValueRefResponseDto[];
  @ApiProperty({
    type: [OfferingVariantValueRefResponseDto],
    description:
      'What the variant holds of its own for the properties it is not made from; several entries share a propertyId when the property holds several values',
  })
  propertyValues: OfferingVariantValueRefResponseDto[];
  @ApiProperty() bomLineCount: number;
  @ApiProperty({ description: "Whether the bill of materials satisfies this variant's fulfilment type" })
  canMarkActive: boolean;
  @ApiProperty({
    enum: ['STOCK', 'ASSEMBLY', 'COMPOSITE', 'SERVICE'],
    description: "Follows the offering's unless pinned — a variety pack inside a stock offering is composite",
  })
  fulfilmentType: string;
  @ApiProperty({ description: 'Pinned to this variant, so an offering-level change no longer cascades to it' })
  isFulfilmentOverridden: boolean;
  @ApiProperty({ description: 'False while a checkout still to become an order holds the variant' })
  canDelete: boolean;
  @ApiProperty({ description: "Follows the offering's tax class unless overridden" })
  taxClassId: string;
  @ApiProperty() taxClassName: string;
  @ApiProperty({ description: 'Pinned to this variant, so an offering-level change no longer cascades to it' })
  isTaxClassOverridden: boolean;
  @ApiProperty({
    description: 'The item MRP the variant’s MRP was worked out from; null for an amount entered by hand or no MRP',
    type: String,
    nullable: true,
  })
  inventoryItemMrpId: string | null;
  @ApiProperty({
    description: 'The MRP of one sales unit; null when none is set',
    type: CurrencyAmountDto,
    nullable: true,
  })
  mrp: CurrencyAmountDto | null;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
