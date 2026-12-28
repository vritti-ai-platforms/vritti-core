import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

import { PriceScaleResponseDto } from './supplier-item-price-response.dto';
export class PriceTimelineSpanResponseDto {
  @ApiProperty({ description: 'The price in force over the span' })
  priceId: string;

  @ApiProperty({ description: 'First day of the span (YYYY-MM-DD)' })
  from: string;

  @ApiPropertyOptional({ description: 'Last day of the span; null runs on with no end', type: String, nullable: true })
  to: string | null;

  @ApiProperty({ type: CurrencyAmountDto })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true })
  schemeFreeQty: number | null;

  @ApiProperty({
    type: () => [PriceScaleResponseDto],
    description: "The price's quantity breaks, lowest quantity first; empty when it has none",
  })
  scales: PriceScaleResponseDto[];

  @ApiProperty({ description: "Whether the price is the site's own, else the one for all its sites" })
  isSiteOwn: boolean;

  @ApiProperty({ description: "Whether the price is the MRP's own, else the one for any MRP" })
  isMrpOwn: boolean;

  @ApiProperty({ description: 'Where the price came from' })
  source: string;

  @ApiProperty({ description: "The price's own validity start (YYYY-MM-DD)" })
  validFrom: string;

  @ApiPropertyOptional({ description: "The price's own validity end", type: String, nullable: true })
  validTo: string | null;

  @ApiPropertyOptional({ description: "The price's own MRP; null for any MRP", type: String, nullable: true })
  mrpId: string | null;

  @ApiPropertyOptional({ description: "The price's own site; null for every site", type: String, nullable: true })
  siteId: string | null;

  @ApiPropertyOptional({
    description: 'The quotation that posted the price, through which alone it then changes',
    type: String,
    nullable: true,
  })
  quotationId: string | null;
}

export class PriceTimelineRowResponseDto {
  @ApiProperty({ description: 'Unique per row: the supplier item, and the MRP when the table shows one row per MRP' })
  key: string;

  @ApiProperty()
  supplierItemId: string;

  @ApiProperty()
  inventoryItemId: string;

  @ApiProperty()
  inventoryItemName: string;

  @ApiProperty()
  supplierId: string;

  @ApiProperty()
  supplierName: string;

  @ApiProperty()
  supplierCode: string;

  @ApiPropertyOptional({ description: "The supplier's code for the item", type: String, nullable: true })
  supplierItemCode: string | null;

  @ApiProperty()
  uomId: string;

  @ApiProperty({ description: 'Unit the prices are per' })
  uomSymbol: string;

  @ApiPropertyOptional({
    description: 'The MRP the line is for when the table shows one line per MRP; null for the price for any MRP',
    type: String,
    nullable: true,
  })
  mrpId: string | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  mrp: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    description: "The price the line pays on the table's as-of day",
    type: CurrencyAmountDto,
    nullable: true,
  })
  priceOnAsOf: CurrencyAmountDto | null;

  @ApiProperty({ type: [PriceTimelineSpanResponseDto], description: 'The most specific price in force over time' })
  spans: PriceTimelineSpanResponseDto[];
}

export class PriceTimelineTableResponseDto extends TableResponseDto<PriceTimelineRowResponseDto> {
  @ApiProperty({ type: [PriceTimelineRowResponseDto] })
  declare result: PriceTimelineRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
