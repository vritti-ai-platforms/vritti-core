import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class SupplierSiteItemRowResponseDto {
  @ApiProperty({ description: 'Supplier item link ID' })
  id: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiPropertyOptional({ description: 'Inventory item name', nullable: true })
  inventoryItemName: string | null;

  @ApiPropertyOptional({
    description: 'Supplier site item ID; null when the site does not carry the item',
    nullable: true,
  })
  supplierSiteItemId: string | null;

  @ApiPropertyOptional({ description: 'Supplier-specific item code', nullable: true })
  supplierItemCode: string | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'Unit price in force at this site today',
    nullable: true,
  })
  unitPrice: CurrencyAmountDto | null;

  @ApiProperty({ description: 'UOM ID' })
  uomId: string;

  @ApiProperty({ description: 'UOM symbol' })
  uomSymbol: string;

  @ApiPropertyOptional({ description: 'Minimum order quantity in force in the purchasing org', nullable: true })
  minOrderQuantity: number | null;

  @ApiProperty({ description: "The supplier item's default lead time in whole days", minimum: 0, maximum: 365 })
  defaultLeadTimeDays: number;

  @ApiProperty({ description: 'Lead time in whole days in force in the purchasing org', minimum: 0, maximum: 365 })
  leadTimeDays: number;

  @ApiProperty({ description: 'Whether buying the item from this supplier at the site is blocked' })
  isBlocked: boolean;

  @ApiPropertyOptional({ description: 'First day the source is valid (ISO date)', type: String, nullable: true })
  validFrom: string | null;

  @ApiPropertyOptional({ description: 'Last day the source is valid (ISO date)', type: String, nullable: true })
  validTo: string | null;

  @ApiProperty({ description: 'Whether this is the preferred supplier for this item' })
  isPreferred: boolean;

  @ApiPropertyOptional({ description: 'Standing free-goods scheme buy qty (e.g. 9 in "9+1").', nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ description: 'Standing free-goods scheme free qty (e.g. 1 in "9+1").', nullable: true })
  schemeFreeQty: number | null;

  @ApiProperty({ description: 'Whether a free-goods scheme applies.' })
  hasScheme: boolean;

  @ApiProperty({ description: 'Whether the unit price is quoted tax-inclusive.' })
  taxInclusive: boolean;

  @ApiPropertyOptional({ description: 'Price rows of the item at all sites (item detail only)' })
  priceCount?: number;

  @ApiPropertyOptional({ description: 'Purchasing organizations the item has prices in (item detail only)' })
  pricedPurchasingOrgCount?: number;

  @ApiPropertyOptional({
    description: 'False once the item has any price — price history is never deleted (item detail only)',
  })
  canDelete?: boolean;
}
