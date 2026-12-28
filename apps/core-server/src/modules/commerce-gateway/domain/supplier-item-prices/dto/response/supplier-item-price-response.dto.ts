import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class PriceScaleResponseDto {
  @ApiProperty({ description: "The quantity the break starts at, in the supplier item's unit" })
  fromQty: number;

  @ApiProperty({ type: CurrencyAmountDto, description: 'The unit price from that quantity up' })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => CurrencyAmountDto,
    description: 'What the content costs from that quantity up, for a price of the content',
    nullable: true,
  })
  contentUnitPrice: CurrencyAmountDto | null;
}

export class SupplierItemPriceResponseDto {
  @ApiProperty({ description: 'Price record ID' })
  id: string;

  @ApiProperty({ description: 'Supplier item ID the price belongs to' })
  supplierItemId: string;

  @ApiProperty({ description: 'Purchasing organization the price belongs to' })
  purchasingOrganizationId: string;

  @ApiPropertyOptional({
    description: "Site the price is for, overriding the purchasing organization's there; null = every site of it",
    type: String,
    nullable: true,
  })
  siteId: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Unit price for this validity window' })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiPropertyOptional({ description: 'Free-goods scheme buy qty', nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ description: 'Free-goods scheme free qty', nullable: true })
  schemeFreeQty: number | null;

  @ApiProperty({
    type: () => [PriceScaleResponseDto],
    description: "The price's quantity breaks, lowest quantity first; empty when it has none",
  })
  scales: PriceScaleResponseDto[];

  @ApiProperty({ description: 'Date the price becomes valid (ISO date)' })
  validFrom: string;

  @ApiPropertyOptional({ description: 'Date the price expires (ISO date); null = open-ended', nullable: true })
  validTo: string | null;

  @ApiProperty({ description: 'How the price was captured', enum: ['QUOTATION', 'MANUAL', 'PURCHASE_ORDER'] })
  source: string;

  @ApiPropertyOptional({
    description: 'Quotation whose posting created the price; it then changes only through the quotation',
    type: String,
    nullable: true,
  })
  quotationId: string | null;

  @ApiPropertyOptional({ description: 'MRP this price was agreed against', nullable: true })
  mrpId: string | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Amount of that MRP', nullable: true })
  mrp: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'Why the price was set or changed', nullable: true })
  note: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
