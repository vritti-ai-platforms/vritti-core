import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsArray, IsOptional, IsString, IsUUID } from 'class-validator';

export const InventoryItemSelectModeValues = {
  PLAIN: 'plain',
  AT_SITE: 'atSite',
  FOR_SUPPLIER: 'forSupplier',
  QUOTATION: 'quotation',
} as const;

export class InventoryItemsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [InventoryItemSelectModeValues.PLAIN] })
  @Equals(InventoryItemSelectModeValues.PLAIN)
  mode: typeof InventoryItemSelectModeValues.PLAIN;

  @ApiPropertyOptional({ description: 'Exclude items already linked to this supplier in every unit they allow' })
  @IsOptional()
  @IsUUID('7')
  excludeOnSupplierId?: string;

  @ApiPropertyOptional({
    description: "Only the items this site does not carry yet — the user's site, or one of the legal entity's sites",
  })
  @IsOptional()
  @IsUUID('7')
  notAtSiteId?: string;

  @ApiPropertyOptional({
    description: "Only the items this site carries — the user's site, or one of the legal entity's sites",
  })
  @IsOptional()
  @IsUUID('7')
  atSiteId?: string;

  @ApiPropertyOptional({ description: 'Leave out the items a line of this order is made of already', format: 'uuid' })
  @IsOptional()
  @IsUUID('7')
  notOnOrderId?: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Only the items of one of these types, e.g. PACKAGING (comma-separated)',
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsString({ each: true })
  types?: string[];

  @ApiPropertyOptional({
    description:
      "The site whose free stock of each item the freeStock additional reads — the user's site, or one of the legal entity's sites",
  })
  @IsOptional()
  @IsUUID('7')
  stockAtSiteId?: string;
}

class SiteInventoryItemsSelectFiltersDto extends SelectOptionsQueryDto {
  @ApiProperty({
    description:
      "The site whose items are listed, each with its stock and levels there — the user's site, or one of the legal entity's sites",
  })
  @IsUUID('7')
  atSiteId: string;

  @ApiPropertyOptional({
    type: [String],
    description: 'Only the items whose stock at the site has one of these statuses (comma-separated)',
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsString({ each: true })
  stockStatus?: string[];

  @ApiPropertyOptional({
    type: [String],
    description: 'Only the items filed under one of these categories (comma-separated)',
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  categoryIds?: string[];
}

export class AtSiteInventoryItemsSelectQueryDto extends SiteInventoryItemsSelectFiltersDto {
  @ApiProperty({ enum: [InventoryItemSelectModeValues.AT_SITE] })
  @Equals(InventoryItemSelectModeValues.AT_SITE)
  mode: typeof InventoryItemSelectModeValues.AT_SITE;

  @ApiPropertyOptional({ description: 'Only the items not on this purchase yet' })
  @IsOptional()
  @IsUUID('7')
  notOnPurchaseId?: string;
}

export class ForSupplierInventoryItemsSelectQueryDto extends SiteInventoryItemsSelectFiltersDto {
  @ApiProperty({ enum: [InventoryItemSelectModeValues.FOR_SUPPLIER] })
  @Equals(InventoryItemSelectModeValues.FOR_SUPPLIER)
  mode: typeof InventoryItemSelectModeValues.FOR_SUPPLIER;

  @ApiProperty({
    description:
      "Marks the items this supplier supplies at the site and leaves out those the site's rules keep from it",
  })
  @IsUUID('7')
  supplierId: string;
}

export class QuotationInventoryItemsSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [InventoryItemSelectModeValues.QUOTATION] })
  @Equals(InventoryItemSelectModeValues.QUOTATION)
  mode: typeof InventoryItemSelectModeValues.QUOTATION;

  @ApiProperty({
    description:
      "The quotation lines are added to: lists the items it can take another line for — every item while its purchasing organization may quote new MRPs, else those it doesn't yet quote in every unit they can be bought in — each unit of their primary unit's measure and every pack unit — with no MRP and every MRP they have there",
  })
  @IsUUID('7')
  quotationId: string;
}

export const INVENTORY_ITEM_SELECT_MODES = {
  [InventoryItemSelectModeValues.PLAIN]: InventoryItemsSelectQueryDto,
  [InventoryItemSelectModeValues.AT_SITE]: AtSiteInventoryItemsSelectQueryDto,
  [InventoryItemSelectModeValues.FOR_SUPPLIER]: ForSupplierInventoryItemsSelectQueryDto,
  [InventoryItemSelectModeValues.QUOTATION]: QuotationInventoryItemsSelectQueryDto,
} as const;
