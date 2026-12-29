import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export const PurchasingDataScopeValues = {
  SITE: 'SITE',
  PURCHASING_ORG: 'PURCHASING_ORG',
  ORG: 'ORG',
} as const;
export type PurchasingDataScope = (typeof PurchasingDataScopeValues)[keyof typeof PurchasingDataScopeValues];

export class PurchasingDataDeliveryResponseDto {
  @ApiPropertyOptional({
    description: "Percent less than ordered that still completes a delivery; null follows the supplier's buying terms",
    type: Number,
    nullable: true,
  })
  underDeliveryTolerancePct: number | null;

  @ApiPropertyOptional({
    description: 'Percent more than ordered that is accepted; null when none is set or any quantity is accepted',
    type: Number,
    nullable: true,
  })
  overDeliveryTolerancePct: number | null;

  @ApiProperty({ description: 'Whether any quantity over what is ordered is accepted' })
  unlimitedOverDelivery: boolean;
}

export class SupplierItemPurchasingDataRowResponseDto {
  @ApiProperty({ description: 'Supplier item ID' })
  supplierItemId: string;

  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Name of the supplier' })
  supplierName: string;

  @ApiProperty({ description: 'Code of the supplier' })
  supplierCode: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Name of the inventory item' })
  inventoryItemName: string;

  @ApiProperty({ description: 'The unit the supplier item is sold in' })
  uomId: string;

  @ApiProperty({ description: 'Symbol of the unit the supplier item is sold in' })
  uomSymbol: string;

  @ApiProperty({ description: 'How many decimals a quantity in the unit may have', example: 0 })
  uomDecimals: number;

  @ApiProperty({ description: "The item's display unit" })
  displayUomId: string;

  @ApiProperty({ description: "Symbol of the item's display unit" })
  displayUomSymbol: string;

  @ApiPropertyOptional({ description: "The supplier's code for the item", type: String, nullable: true })
  supplierItemCode: string | null;

  @ApiPropertyOptional({ description: 'What the supplier calls the item', type: String, nullable: true })
  supplierItemName: string | null;

  @ApiProperty({ description: 'The site the values are in force at' })
  siteId: string;

  @ApiPropertyOptional({
    description:
      "Price in force today in the purchasing organization at the site: the site's own, else the one for all its sites",
    type: CurrencyAmountDto,
    nullable: true,
  })
  unitPrice: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    description:
      "The price in force per the item's display unit; the same as unitPrice when the supplier sells in that unit, null without a price or a conversion",
    type: CurrencyAmountDto,
    nullable: true,
  })
  displayUnitPrice: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    description: 'Lead time in whole days in force at the site; null when unknown',
    type: Number,
    nullable: true,
  })
  leadTimeDays: number | null;

  @ApiProperty({ description: 'Scope the lead time comes from', enum: Object.values(PurchasingDataScopeValues) })
  leadTimeScope: PurchasingDataScope;

  @ApiProperty({ description: 'Name of the site, purchasing org or organization the lead time comes from' })
  leadTimeScopeName: string;

  @ApiPropertyOptional({ description: 'Minimum order in force at the site', type: Number, nullable: true })
  minOrderQuantity: number | null;

  @ApiProperty({ description: 'Scope the minimum order comes from', enum: Object.values(PurchasingDataScopeValues) })
  minOrderScope: PurchasingDataScope;

  @ApiProperty({ description: 'Name of the site, purchasing org or organization the minimum order comes from' })
  minOrderScopeName: string;

  @ApiPropertyOptional({ description: 'Order multiple in force at the site', type: Number, nullable: true })
  orderMultiple: number | null;

  @ApiProperty({
    description: 'Scope the order multiple comes from',
    enum: Object.values(PurchasingDataScopeValues),
  })
  orderMultipleScope: PurchasingDataScope;

  @ApiProperty({ description: 'Name of the site or purchasing org the order multiple comes from' })
  orderMultipleScopeName: string;

  @ApiPropertyOptional({
    description:
      "Lead time the site falls back to when it sets none: the purchasing org's for every site, else the organization's",
    type: Number,
    nullable: true,
  })
  fallbackLeadTimeDays: number | null;

  @ApiPropertyOptional({
    description:
      "Minimum order the site falls back to when it sets none: the purchasing org's for every site, else the organization's",
    type: Number,
    nullable: true,
  })
  fallbackMinOrderQuantity: number | null;

  @ApiProperty({
    description: 'Scope the fallback lead time comes from',
    enum: Object.values(PurchasingDataScopeValues),
  })
  fallbackLeadTimeScope: PurchasingDataScope;

  @ApiProperty({ description: 'Name of the purchasing org or organization the fallback lead time comes from' })
  fallbackLeadTimeScopeName: string;

  @ApiProperty({
    description: 'Scope the fallback minimum order comes from',
    enum: Object.values(PurchasingDataScopeValues),
  })
  fallbackMinOrderScope: PurchasingDataScope;

  @ApiProperty({ description: 'Name of the purchasing org or organization the fallback minimum order comes from' })
  fallbackMinOrderScopeName: string;

  @ApiPropertyOptional({
    description: "Order multiple the site falls back to when it sets none: the purchasing org's for every site",
    type: Number,
    nullable: true,
  })
  fallbackOrderMultiple: number | null;

  @ApiProperty({
    description: 'Scope the fallback order multiple comes from',
    enum: Object.values(PurchasingDataScopeValues),
  })
  fallbackOrderMultipleScope: PurchasingDataScope;

  @ApiProperty({ description: 'Name of the purchasing org the fallback order multiple comes from' })
  fallbackOrderMultipleScopeName: string;

  @ApiPropertyOptional({
    description: "The site's own delivery limits; null when it holds no values of its own",
    type: () => PurchasingDataDeliveryResponseDto,
    nullable: true,
  })
  ownDelivery: PurchasingDataDeliveryResponseDto | null;

  @ApiPropertyOptional({
    description: 'The delivery limits set for every site; null when no values are set for every site',
    type: () => PurchasingDataDeliveryResponseDto,
    nullable: true,
  })
  fallbackDelivery: PurchasingDataDeliveryResponseDto | null;

  @ApiProperty({ description: "Whether the site holds any value of the item's own" })
  hasOwnValues: boolean;
}
