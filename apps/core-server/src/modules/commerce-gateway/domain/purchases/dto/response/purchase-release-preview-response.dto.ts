import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PurchaseReleaseDraftResponseDto {
  @ApiProperty({ description: 'Supplier the draft PO is for' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: 'Currency of the draft PO (ISO 4217)', example: 'INR' })
  currencyCode: string;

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
}

export class PurchaseReleaseBlockerResponseDto {
  @ApiProperty({ description: 'Purchase item that cannot be released' })
  itemId: string;

  @ApiProperty({ type: [String], description: 'Why it cannot be released' })
  problems: string[];
}

export class PurchaseReleasePreviewResponseDto {
  @ApiProperty({
    type: [PurchaseReleaseDraftResponseDto],
    description: 'The draft POs the release joins or opens, one per supplier and currency',
  })
  drafts: PurchaseReleaseDraftResponseDto[];

  @ApiProperty({
    type: [String],
    description: 'Currencies (ISO 4217) the release needs an exchange rate for',
    example: ['USD'],
  })
  ratesNeeded: string[];

  @ApiProperty({
    type: [String],
    description: 'Items of direct purchase types, released without a PO to wait for a direct receipt or invoice',
  })
  waitingItemIds: string[];

  @ApiProperty({ type: [PurchaseReleaseBlockerResponseDto], description: 'Items that cannot be released and why' })
  blockers: PurchaseReleaseBlockerResponseDto[];
}
