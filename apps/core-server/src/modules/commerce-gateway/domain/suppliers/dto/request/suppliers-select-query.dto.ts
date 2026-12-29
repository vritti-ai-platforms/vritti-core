import {
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
} from 'class-validator';
import { IsWorkspaceSite } from '@/security/validators/is-workspace-site.validator';

export const SupplierSelectModeValues = {
  ALL: 'all',
  ITEM: 'item',
  NEW_ITEM_SUPPLIER: 'newItemSupplier',
  ORDER: 'order',
  DELIVERY: 'delivery',
  RECEIPT: 'receipt',
  INVOICE: 'invoice',
  QUOTATION: 'quotation',
  QUOTATION_REQUEST: 'quotationRequest',
  PRICED: 'priced',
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

// Every supplier of the workspace, inactive ones too: table filters and the supplier switcher
export class AllSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.ALL] })
  @Equals(SupplierSelectModeValues.ALL)
  mode: typeof SupplierSelectModeValues.ALL;
}

// The active suppliers an inventory item can be set up for
export class NewItemSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.NEW_ITEM_SUPPLIER] })
  @Equals(SupplierSelectModeValues.NEW_ITEM_SUPPLIER)
  mode: typeof SupplierSelectModeValues.NEW_ITEM_SUPPLIER;
}

// The suppliers a purchase order can be placed with: active and not blocked in the purchasing organization
export class OrderSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.ORDER] })
  @Equals(SupplierSelectModeValues.ORDER)
  mode: typeof SupplierSelectModeValues.ORDER;

  @ApiProperty({
    description: 'The purchasing organization the suppliers are bought from in, whose terms the options carry',
  })
  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The suppliers an inbound delivery can come from: active and not blocked in the purchasing organization
export class DeliverySuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.DELIVERY] })
  @Equals(SupplierSelectModeValues.DELIVERY)
  mode: typeof SupplierSelectModeValues.DELIVERY;

  @ApiProperty({
    description: 'The purchasing organization the suppliers are bought from in, whose terms the options carry',
  })
  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The outside suppliers goods are received from without an order or with their invoice; one of our own sites always
// has an order
export class ReceiptSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.RECEIPT] })
  @Equals(SupplierSelectModeValues.RECEIPT)
  mode: typeof SupplierSelectModeValues.RECEIPT;

  @ApiProperty({
    description: 'The purchasing organization the suppliers are bought from in, whose terms the options carry',
  })
  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The outside suppliers an invoice can be entered for, inactive and blocked ones too, as they may still bill what was
// bought; one of our own sites bills by itself
export class InvoiceSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.INVOICE] })
  @Equals(SupplierSelectModeValues.INVOICE)
  mode: typeof SupplierSelectModeValues.INVOICE;

  @ApiProperty({
    description: 'The purchasing organization the suppliers are bought from in, whose terms the options carry',
  })
  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The outside suppliers active in the request's purchasing organization, which a quotation can be entered for
export class QuotationSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.QUOTATION] })
  @Equals(SupplierSelectModeValues.QUOTATION)
  mode: typeof SupplierSelectModeValues.QUOTATION;
}

// The outside suppliers a purchase can request a quotation from: orderable in its purchasing organization and without a
// quotation yet for at least one of its items still to allocate, whatever the sites' sourcing rules allow
export class QuotationRequestSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [SupplierSelectModeValues.QUOTATION_REQUEST] })
  @Equals(SupplierSelectModeValues.QUOTATION_REQUEST)
  mode: typeof SupplierSelectModeValues.QUOTATION_REQUEST;

  @ApiProperty({ description: 'The purchase whose items still to allocate are to be quoted' })
  @IsUUID('7')
  purchaseId: string;
}

// The suppliers an item can be allocated to at a site, each with its price for it there
export class PricedSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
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

  @ApiPropertyOptional({ description: 'Only active suppliers' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  @ApiPropertyOptional({
    description: "Only the suppliers that supply the item at the site (the site's rules may already)",
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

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
    description:
      'FREIGHT lists the suppliers marked as a carrier, INSURANCE those marked as an insurer, CUSTOMS those marked as a customs agent',
  })
  @IsIn(Object.values(DeliveryCostCategoryValues))
  category: DeliveryCostCategory;

  @ApiPropertyOptional({
    description: 'Import consignment whose cost it is: also lists the suppliers of its goods, who may bill it too',
  })
  @IsOptional()
  @IsUUID('7')
  importConsignmentId?: string;
}

export const SUPPLIER_SELECT_MODES = {
  [SupplierSelectModeValues.ALL]: AllSuppliersSelectQueryDto,
  [SupplierSelectModeValues.ITEM]: ItemSuppliersSelectQueryDto,
  [SupplierSelectModeValues.NEW_ITEM_SUPPLIER]: NewItemSuppliersSelectQueryDto,
  [SupplierSelectModeValues.ORDER]: OrderSuppliersSelectQueryDto,
  [SupplierSelectModeValues.DELIVERY]: DeliverySuppliersSelectQueryDto,
  [SupplierSelectModeValues.RECEIPT]: ReceiptSuppliersSelectQueryDto,
  [SupplierSelectModeValues.INVOICE]: InvoiceSuppliersSelectQueryDto,
  [SupplierSelectModeValues.QUOTATION]: QuotationSuppliersSelectQueryDto,
  [SupplierSelectModeValues.QUOTATION_REQUEST]: QuotationRequestSuppliersSelectQueryDto,
  [SupplierSelectModeValues.PRICED]: PricedSuppliersSelectQueryDto,
  [SupplierSelectModeValues.ENROLLABLE]: EnrollableSuppliersSelectQueryDto,
  [SupplierSelectModeValues.BILLER]: BillerSuppliersSelectQueryDto,
} as const;
