import { PurchaseLineControlsResponseDto } from '@commerce/purchases/dto/response/purchase-way-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class LastOrderRefResponseDto {
  @ApiProperty({ format: 'uuid' }) purchaseOrderId: string;
  @ApiProperty({ example: 'PO-202611-0007' }) poNumber: string;
  @ApiProperty({ description: 'The order date (YYYY-MM-DD)' }) orderDate: string;
}

export class PurchaseOrderItemDefaultsResponseDto extends PurchaseLineControlsResponseDto {
  @ApiPropertyOptional({
    description:
      "The supplier's unit for the item at the site, else the one asked for; null when the supplier has none",
    type: String,
    nullable: true,
  })
  uomId: string | null;

  @ApiPropertyOptional({
    description:
      "The item's current MRP in that unit and the PO's currency, else the one asked for; null when it has none",
    type: String,
    nullable: true,
  })
  mrpId: string | null;

  @ApiPropertyOptional({ description: 'The amount of that MRP', type: () => CurrencyAmountDto, nullable: true })
  mrp: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    description: "The supplier's own code for the item in that unit",
    type: String,
    nullable: true,
  })
  supplierItemCode: string | null;

  @ApiPropertyOptional({
    description: 'The least the supplier sells of the item per order, in that unit',
    type: Number,
    nullable: true,
  })
  minOrderQuantity: number | null;

  @ApiPropertyOptional({
    description:
      "The price in force at the site for the supplier's item in that unit and MRP; with none, what the site last ordered it at for that MRP",
    type: () => CurrencyAmountDto,
    nullable: true,
  })
  unitPrice: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    description:
      'The purchase order unitPrice is read from when it is what the site last ordered the item at; null for a price in force, or no price',
    type: () => LastOrderRefResponseDto,
    nullable: true,
  })
  unitPriceLastOrder: LastOrderRefResponseDto | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  schemeFreeQty: number | null;

  @ApiProperty({ description: "The order date plus the supplier's lead time for the item at the site (YYYY-MM-DD)" })
  expectedDeliveryDate: string;
}
