import { ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';

export const PurchaseReleaseDraftKindValues = {
  PURCHASE_ORDER: 'PURCHASE_ORDER',
  STOCK_TRANSFER: 'STOCK_TRANSFER',
} as const;

export class PurchaseReleaseOrderDraftResponseDto {
  @ApiProperty({ enum: [PurchaseReleaseDraftKindValues.PURCHASE_ORDER], description: 'A draft purchase order' })
  kind: typeof PurchaseReleaseDraftKindValues.PURCHASE_ORDER;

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
}

export class PurchaseReleaseTransferDraftResponseDto {
  @ApiProperty({
    enum: [PurchaseReleaseDraftKindValues.STOCK_TRANSFER],
    description: 'A draft stock transfer from one of our sites',
  })
  kind: typeof PurchaseReleaseDraftKindValues.STOCK_TRANSFER;

  @ApiProperty({ description: 'Site the draft transfer brings stock to' })
  siteId: string;

  @ApiProperty({ description: 'Internal supplier the draft transfer is from' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: "Site the stock is sent from, the internal supplier's" })
  supplyingSiteId: string;

  @ApiProperty({ description: 'Purchasing group (desk) of the draft transfer', format: 'uuid' })
  purchasingGroupId: string;

  @ApiPropertyOptional({
    description: "The site's open draft transfer from the supplier the release joins; null when it opens a new one",
    type: String,
    nullable: true,
  })
  stockTransferId: string | null;

  @ApiPropertyOptional({ description: 'Number of that draft transfer', type: String, nullable: true })
  transferNumber: string | null;

  @ApiProperty({ description: 'Whether the release opens a new draft transfer' })
  isNew: boolean;

  @ApiProperty({ type: [String], description: 'Purchase items the draft transfer receives' })
  itemIds: string[];
}

export type PurchaseReleaseDraftResponseDto =
  | PurchaseReleaseOrderDraftResponseDto
  | PurchaseReleaseTransferDraftResponseDto;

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
  @ApiProperty({ description: 'Purchase item that cannot be released' })
  itemId: string;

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
    description:
      'The drafts the release joins or opens: a draft PO per site, supplier, purchasing group and currency, and a draft stock transfer per site, internal supplier and purchasing group',
    type: 'array',
    items: {
      oneOf: [
        { $ref: getSchemaPath(PurchaseReleaseOrderDraftResponseDto) },
        { $ref: getSchemaPath(PurchaseReleaseTransferDraftResponseDto) },
      ],
      discriminator: {
        propertyName: 'kind',
        mapping: {
          [PurchaseReleaseDraftKindValues.PURCHASE_ORDER]: getSchemaPath(PurchaseReleaseOrderDraftResponseDto),
          [PurchaseReleaseDraftKindValues.STOCK_TRANSFER]: getSchemaPath(PurchaseReleaseTransferDraftResponseDto),
        },
      },
    },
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

  @ApiProperty({ type: [PurchaseReleaseBlockerResponseDto], description: 'Items that cannot be released and why' })
  blockers: PurchaseReleaseBlockerResponseDto[];
}
