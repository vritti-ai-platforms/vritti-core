import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ExchangeRatioDto,
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
} from '@/db/schema';

export class AddPurchaseOrderItemDto {
  @IsUUID('7')
  purchaseOrderId: string;

  @IsUUID('7')
  inventoryItemId: string;

  // One of the item's units; the supplier's item in it, when there is one, defaults the scheme and delivery
  @IsUUID('7')
  uomId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  uomQty: number;

  // One of the item's MRPs in the unit and the PO's currency; the current one when omitted, none when null
  @IsOptional()
  @IsUUID('7')
  mrpId?: string | null;

  // A new MRP in the PO's currency, recorded on the item when the purchasing org may; instead of mrpId
  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto;

  @IsCurrency()
  unitPrice: CurrencyAmountDto;

  // Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @IsOptional()
  @IsBoolean()
  isEstimatedPrice?: boolean;

  // Each starts as the supplier's buying terms have it when left out
  @IsOptional()
  @IsIn(Object.values(PurchaseConfirmationValues))
  confirmation?: PurchaseConfirmation;

  @IsOptional()
  @IsIn(Object.values(PurchaseInvoicingValues))
  invoicing?: PurchaseInvoicing;

  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  conversionRate?: ExchangeRatioDto;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number;

  @IsOptional()
  @IsBoolean()
  hasScheme?: boolean;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'expectedDeliveryDate must be YYYY-MM-DD' })
  expectedDeliveryDate?: string;
}
