import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import {
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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

export class AddPurchaseOrderItemDto {
  @ApiProperty({ description: "Inventory item the PO's site carries" })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({
    description:
      "One of the item's units; the supplier's item in it, when there is one, defaults the scheme and delivery",
  })
  @IsUUID('7')
  uomId: string;

  @ApiProperty({ description: 'Ordered uomQty', example: 100 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  uomQty: number;

  @ApiPropertyOptional({
    description:
      "One of the item's MRPs in the unit and the PO's currency; the current one when omitted, none when null",
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  mrpId?: string | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      "A new MRP in the PO's currency, recorded on the item when the purchasing organization may; instead of mrpId",
  })
  @IsOptional()
  @IsCurrency()
  mrp?: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      "Unit price in the PO currency, or in another of the supplier's currencies to be converted at the PO's rate for it. Required, except on an order to one of our own sites, whose lines the supplying company's catalog prices",
  })
  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto;

  @ApiPropertyOptional({
    description:
      'Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves; only for an item with a unit measuring its content',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @ApiPropertyOptional({
    description:
      'Whether the unit price is an estimate; the invoice brings the actual price, checked against the estimated price tolerance',
  })
  @IsOptional()
  @IsBoolean()
  isEstimatedPrice?: boolean;

  @ApiPropertyOptional({
    description:
      "What the supplier sends before the line's goods; the supplier's when left out. Left out on an order to one of our own sites; NONE when the goods arrive with no order",
    enum: PurchaseConfirmationValues,
  })
  @IsOptional()
  @IsIn(Object.values(PurchaseConfirmationValues))
  confirmation?: PurchaseConfirmation;

  @ApiPropertyOptional({
    description:
      "How the line's invoice comes; the supplier's when left out. Left out on an order to one of our own sites. A self-invoiced line at an estimated price waits for the supplier's invoice",
    enum: PurchaseInvoicingValues,
  })
  @IsOptional()
  @IsIn(Object.values(PurchaseInvoicingValues))
  invoicing?: PurchaseInvoicing;

  @ApiPropertyOptional({
    description:
      "1 unit of unitPrice's currency in the PO currency, when it is not the PO currency and no rate is stored on the PO for it yet; once given it applies to every line in that currency",
    type: () => ExchangeRatioDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  conversionRate?: ExchangeRatioDto;

  @ApiPropertyOptional({
    description: 'Free-goods scheme buy qty (e.g. 9 in "9+1"). Prefilled from the supplier item.',
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number;

  @ApiPropertyOptional({ description: 'Free-goods scheme free qty (e.g. 1 in "9+1").' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number;

  @ApiPropertyOptional({ description: 'Whether a free-goods scheme applies.' })
  @IsOptional()
  @IsBoolean()
  hasScheme?: boolean;

  @ApiPropertyOptional({
    description:
      "Date the line is expected to be delivered (YYYY-MM-DD), on or after the order date. Defaults to the order date plus the supplier item's lead time at the PO's site.",
    example: '2026-04-25',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'expectedDeliveryDate must be YYYY-MM-DD' })
  expectedDeliveryDate?: string;
}
