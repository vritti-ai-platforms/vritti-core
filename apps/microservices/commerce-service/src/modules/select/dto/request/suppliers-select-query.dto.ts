import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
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
  ValidateNested,
} from 'class-validator';
import { BILLED_COST_CATEGORIES, type BilledCostCategory } from '@/db/schema';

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
  // Only suppliers that are one of our own sites
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalOnly?: boolean;
}

// Every supplier of the workspace, inactive ones too: table filters and the supplier switcher
export class AllSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.ALL)
  mode: typeof SupplierSelectModeValues.ALL;
}

// The active suppliers an inventory item can be set up for
export class NewItemSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.NEW_ITEM_SUPPLIER)
  mode: typeof SupplierSelectModeValues.NEW_ITEM_SUPPLIER;
}

// The suppliers a purchase order can be placed with: active and not blocked in the purchasing organization
export class OrderSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.ORDER)
  mode: typeof SupplierSelectModeValues.ORDER;

  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The suppliers an inbound delivery can come from: active and not blocked in the purchasing organization
export class DeliverySuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.DELIVERY)
  mode: typeof SupplierSelectModeValues.DELIVERY;

  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The outside suppliers goods are received from without an order or with their invoice; one of our own sites always
// has an order
export class ReceiptSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierSelectModeValues.RECEIPT)
  mode: typeof SupplierSelectModeValues.RECEIPT;

  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The outside suppliers an invoice can be entered for, inactive and blocked ones too, as they may still bill what was
// bought; one of our own sites bills by itself
export class InvoiceSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierSelectModeValues.INVOICE)
  mode: typeof SupplierSelectModeValues.INVOICE;

  @IsUUID('7')
  purchasingOrganizationId: string;
}

// The outside suppliers active in the request's purchasing organization, which a quotation can be entered for
export class QuotationSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierSelectModeValues.QUOTATION)
  mode: typeof SupplierSelectModeValues.QUOTATION;
}

// The outside suppliers a purchase can request a quotation from: orderable in its purchasing organization and without a
// quotation yet for at least one of its items still to allocate, whatever the sites' sourcing rules allow
export class QuotationRequestSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierSelectModeValues.QUOTATION_REQUEST)
  mode: typeof SupplierSelectModeValues.QUOTATION_REQUEST;

  @IsUUID('7')
  purchaseId: string;
}

// The suppliers an item can be allocated to at a site, each with its price for it there
export class PricedSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.PRICED)
  mode: typeof SupplierSelectModeValues.PRICED;

  @IsUUID('7')
  enrolledAtSiteId: string;

  // The purchasing org the suppliers' prices are read in
  @IsUUID('7')
  purchasingOrganizationId: string;

  @IsUUID('7')
  pricedItemId: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  // Only the suppliers that supply the item at the site
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

  @IsUUID('7')
  pricedUomId: string;

  // How much is to be ordered, in pricedUomId: each price also says what one unit costs at this quantity
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  pricedQuantity?: number;

  // The day the prices are read on (YYYY-MM-DD, not after today at the site); today when left out
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'onDate must be YYYY-MM-DD' })
  onDate?: string;

  // The site and those of ours that may supply it: one that would invoice it is left out when its catalog does not sell
  // the item
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteTaxContextDto)
  siteTaxContexts: SiteTaxContextDto[];
}

// The suppliers that sell an inventory item: those with a supplier item for it, in any unit
export class ItemSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.ITEM)
  mode: typeof SupplierSelectModeValues.ITEM;

  @IsUUID('7')
  inventoryItemId: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;
}

// The organization's active suppliers the request's workspace — a purchasing organization or a legal entity — has not
// enrolled yet
export class EnrollableSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.ENROLLABLE)
  mode: typeof SupplierSelectModeValues.ENROLLABLE;
}

// The active suppliers who may bill the freight, insurance or customs of an order besides its own supplier: those
// marked as a carrier, an insurer or a customs agent, enrolled anywhere or not
export class BillerSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierSelectModeValues.BILLER)
  mode: typeof SupplierSelectModeValues.BILLER;

  @IsIn(BILLED_COST_CATEGORIES)
  category: BilledCostCategory;

  // The import whose cost it is: the suppliers of its goods may bill it too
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
