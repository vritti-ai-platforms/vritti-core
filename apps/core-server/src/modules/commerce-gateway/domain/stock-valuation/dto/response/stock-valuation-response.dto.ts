import { ApiProperty } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { PRICE_CONTROLS, VALUATION_RUN_METHODS } from '../request/stock-valuation.dto';

export class ValuationSettingsResponseDto {
  @ApiProperty({ enum: PRICE_CONTROLS }) defaultPriceControl: (typeof PRICE_CONTROLS)[number];
  @ApiProperty({ description: 'Whether the legal entity reports its stock first in, first out' }) reportsFifo: boolean;
}

export class ValuationRunCreateResponseDto {
  @ApiProperty() id: string;
}

export class ValuationRunResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() siteId: string;
  @ApiProperty() siteName: string;
  @ApiProperty() siteCode: string;
  @ApiProperty({ enum: VALUATION_RUN_METHODS }) method: (typeof VALUATION_RUN_METHODS)[number];
  @ApiProperty({ description: 'How many items the site held stock of' }) itemCount: number;
  @ApiProperty({ description: 'What the books hold the stock at', type: CurrencyAmountDto })
  bookValue: CurrencyAmountDto;
  @ApiProperty({ description: 'What the method values the stock at', type: CurrencyAmountDto })
  runValue: CurrencyAmountDto;
  @ApiProperty({ description: 'The run value less the book value', type: CurrencyAmountDto })
  difference: CurrencyAmountDto;
  @ApiProperty() createdAt: string;
}

export class ValuationRunTableResponseDto extends TableResponseDto<ValuationRunResponseDto> {
  @ApiProperty({ type: [ValuationRunResponseDto] })
  declare result: ValuationRunResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiProperty({ type: String, nullable: true })
  declare activeViewId: string | null;
}

export class ValuationRunItemResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() inventoryItemId: string;
  @ApiProperty() inventoryItemName: string;
  @ApiProperty({ type: String, nullable: true }) inventoryItemSku: string | null;
  @ApiProperty({ description: "The symbol of the item's stock unit" }) uomSymbol: string;
  @ApiProperty({ description: 'Stock on hand when the run was made, in the stock unit' }) onHand: number;
  @ApiProperty({ type: CurrencyAmountDto }) bookValue: CurrencyAmountDto;
  @ApiProperty({ type: CurrencyAmountDto }) runValue: CurrencyAmountDto;
  @ApiProperty({ type: CurrencyAmountDto }) difference: CurrencyAmountDto;
  @ApiProperty({
    description:
      'Stock on hand no receipt on record covers, which a first in, first out run values at the valuation price',
  })
  uncoveredQuantity: number;
}

export class ValuationRunItemTableResponseDto extends TableResponseDto<ValuationRunItemResponseDto> {
  @ApiProperty({ type: [ValuationRunItemResponseDto] })
  declare result: ValuationRunItemResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiProperty({ type: String, nullable: true })
  declare activeViewId: string | null;
}
