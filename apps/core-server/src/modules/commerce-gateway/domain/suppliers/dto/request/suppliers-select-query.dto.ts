import {
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
  ValidateIf,
} from 'class-validator';
import { IsWorkspaceSite } from '@/security/validators/is-workspace-site.validator';

export const SupplierSelectModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
  ITEM: 'item',
  ENROLLABLE: 'enrollable',
  BILLER: 'biller',
} as const;

// What every supplier picker can be narrowed by
class SupplierOptionsQueryDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({ description: 'Only suppliers that are one of our own sites' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalOnly?: boolean;
}

class SupplierSelectFiltersDto extends SupplierOptionsQueryDto {
  @ApiPropertyOptional({ description: 'Only active suppliers' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  @ApiPropertyOptional({ description: 'Only suppliers with a supplier item for this inventory item' })
  @IsOptional()
  @IsUUID('7')
  inventoryItemId?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      "Marks the suppliers the legal entity set up any of these inventory items for (comma-separated); onlySupplying or the site's rules keep only them",
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  supplyingInventoryItemIds?: string[];

  @ApiPropertyOptional({
    description:
      "With supplyingInventoryItemIds, only the suppliers that supply the item at the site (the site's rules may already)",
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

  @ApiPropertyOptional({
    description:
      "Marks, and where the site's rules require it keeps, the suppliers set up for this purchase's items still to allocate",
  })
  @IsOptional()
  @IsUUID('7')
  forPurchaseId?: string;
}

export class SuppliersSelectQueryDto extends SupplierSelectFiltersDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.PLAIN] })
  @Equals(SupplierSelectModeValues.PLAIN)
  mode: typeof SupplierSelectModeValues.PLAIN;

  @ApiPropertyOptional({
    description: 'The purchasing organization whose terms (currencies, payment term) the options carry',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingOrganizationId?: string;

  @ApiPropertyOptional({
    description:
      "Only suppliers with an active enrollment at this one of the workspace's sites (the legal entity's, or those the purchasing organization buys for); required with supplyingInventoryItemIds or forPurchaseId",
  })
  @ValidateIf(
    (query: SuppliersSelectQueryDto) =>
      query.enrolledAtSiteId !== undefined ||
      query.supplyingInventoryItemIds !== undefined ||
      query.forPurchaseId !== undefined,
  )
  @IsUUID('7')
  @IsWorkspaceSite()
  enrolledAtSiteId?: string;
}

export class PricedSuppliersSelectQueryDto extends SupplierSelectFiltersDto {
  @ApiProperty({ description: "The purchasing organization the suppliers' prices are read in" })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiProperty({ enum: [SupplierSelectModeValues.PRICED] })
  @Equals(SupplierSelectModeValues.PRICED)
  mode: typeof SupplierSelectModeValues.PRICED;

  @ApiProperty({
    description:
      "The workspace's site (the legal entity's, or one the purchasing organization buys for) the suppliers are enrolled at and priced for",
  })
  @IsUUID('7')
  @IsWorkspaceSite()
  enrolledAtSiteId: string;

  @ApiProperty({
    description:
      "The inventory item priced: itemPrice is each supplier's price on onDate (else today) for it in pricedUomId at the site (the site's own, else the legal entity's), null when it has none in that unit",
  })
  @IsUUID('7')
  pricedItemId: string;

  @ApiProperty({ description: 'The unit pricedItemId is priced in' })
  @IsUUID('7')
  pricedUomId: string;

  @ApiPropertyOptional({
    description:
      "How much is to be ordered, in pricedUomId: itemPrice.quantityUnitPrice is then what one unit costs at this quantity, by the price's quantity breaks",
    example: 250,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  pricedQuantity?: number;

  @ApiPropertyOptional({
    description:
      "The day itemPrice is read on (YYYY-MM-DD), not after today at the site, e.g. an allocation's order date; today when left out",
    example: '2026-12-10',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'onDate must be YYYY-MM-DD' })
  onDate?: string;
}

export class ItemSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.ITEM] })
  @Equals(SupplierSelectModeValues.ITEM)
  mode: typeof SupplierSelectModeValues.ITEM;

  @ApiProperty({
    description: 'The suppliers that sell this inventory item: those with a supplier item for it, in any unit',
  })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiPropertyOptional({ description: 'Only active suppliers' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;
}

// The organization's active suppliers the request's workspace has not enrolled yet
export class EnrollableSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.ENROLLABLE] })
  @Equals(SupplierSelectModeValues.ENROLLABLE)
  mode: typeof SupplierSelectModeValues.ENROLLABLE;
}

// The active suppliers who may bill the freight or the customs of an order besides its own supplier
export class BillerSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.BILLER] })
  @Equals(SupplierSelectModeValues.BILLER)
  mode: typeof SupplierSelectModeValues.BILLER;

  @ApiProperty({
    enum: Object.values(DeliveryCostCategoryValues),
    description: 'FREIGHT lists the suppliers marked as a carrier, CUSTOMS those marked as a customs agent',
  })
  @IsIn(Object.values(DeliveryCostCategoryValues))
  category: DeliveryCostCategory;
}

export const SUPPLIER_SELECT_MODES = {
  [SupplierSelectModeValues.PLAIN]: SuppliersSelectQueryDto,
  [SupplierSelectModeValues.PRICED]: PricedSuppliersSelectQueryDto,
  [SupplierSelectModeValues.ITEM]: ItemSuppliersSelectQueryDto,
  [SupplierSelectModeValues.ENROLLABLE]: EnrollableSuppliersSelectQueryDto,
  [SupplierSelectModeValues.BILLER]: BillerSuppliersSelectQueryDto,
} as const;
