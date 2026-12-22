import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PurchaseReleaseDraftResponseDto {
  @ApiProperty({ description: 'Site the draft PO orders for' })
  siteId: string;

  @ApiProperty({ description: "Legal entity the draft PO belongs to, the site's" })
  legalEntityId: string;

  @ApiProperty({ description: 'Supplier the draft PO is for' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: 'Purchasing group (desk) of the draft PO', format: 'uuid' })
  purchasingGroupId: string;

  @ApiProperty({ description: 'Currency of the draft PO (ISO 4217)', example: 'INR' })
  currencyCode: string;

  @ApiPropertyOptional({
    description:
      "The draft PO's fixed order date (YYYY-MM-DD) for allocations with their own order date; null for the undated draft",
    type: String,
    nullable: true,
  })
  orderDate: string | null;

  @ApiPropertyOptional({
    description: "The supplier's open draft PO the release joins; null when it opens a new one",
    type: String,
    nullable: true,
  })
  purchaseOrderId: string | null;

  @ApiPropertyOptional({ description: 'Number of that draft PO', type: String, nullable: true })
  poNumber: string | null;

  @ApiProperty({ description: 'Whether the release opens a new draft PO' })
  isNew: boolean;

  @ApiProperty({
    description: "Whether the new draft PO is in a currency other than the legal entity's and needs a rate",
  })
  needsRate: boolean;

  @ApiProperty({ type: [String], description: 'Purchase items the draft PO receives' })
  itemIds: string[];

  @ApiProperty({ type: [String], description: 'Allocations the draft PO receives' })
  allocationIds: string[];
}

export class PurchaseReleaseRateResponseDto {
  @ApiProperty({ description: 'Currency the rate converts (ISO 4217)', example: 'USD' })
  currencyCode: string;

  @ApiProperty({ description: 'Legal entity currency the rate converts into (ISO 4217)', example: 'INR' })
  toCurrencyCode: string;
}

export class PurchaseReleaseMissingLegalEntityResponseDto {
  @ApiProperty({ description: 'Supplier allocated the item' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: "Legal entity of the item's site the supplier is not enrolled in" })
  legalEntityId: string;
}

export class PurchaseReleaseBlockerResponseDto {
  @ApiProperty({ description: 'Purchase item that cannot be released, or whose allocation cannot be' })
  itemId: string;

  @ApiPropertyOptional({
    description: 'Allocation that cannot be released, in an allocation release; null in an item release',
    type: String,
    nullable: true,
  })
  allocationId: string | null;

  @ApiProperty({ type: [String], description: 'Why it cannot be released' })
  problems: string[];

  @ApiProperty({
    type: [PurchaseReleaseMissingLegalEntityResponseDto],
    description: "Suppliers of the item not set up at the legal entity of the item's site",
  })
  missingLegalEntities: PurchaseReleaseMissingLegalEntityResponseDto[];
}

export class PurchaseReleasePreviewResponseDto {
  @ApiProperty({
    type: [PurchaseReleaseDraftResponseDto],
    description: 'The draft POs the release joins or opens, one per site, supplier, purchasing group and currency',
  })
  drafts: PurchaseReleaseDraftResponseDto[];

  @ApiProperty({
    type: [PurchaseReleaseRateResponseDto],
    description: 'Currency pairs the release needs an exchange rate for, each into a legal entity currency',
  })
  ratesNeeded: PurchaseReleaseRateResponseDto[];

  @ApiProperty({
    type: [String],
    description: 'Items of direct purchase types, released without a PO to wait for a direct receipt or invoice',
  })
  waitingItemIds: string[];

  @ApiProperty({
    type: [String],
    description: 'Allocations of direct purchase types, released without a PO to wait for a direct receipt or invoice',
  })
  waitingAllocationIds: string[];

  @ApiProperty({
    type: [PurchaseReleaseBlockerResponseDto],
    description: 'Items, or allocations in an allocation release, that cannot be released and why',
  })
  blockers: PurchaseReleaseBlockerResponseDto[];
}
