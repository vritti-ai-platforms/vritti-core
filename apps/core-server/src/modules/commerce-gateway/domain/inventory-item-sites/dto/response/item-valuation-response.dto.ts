import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { PRICE_CONTROLS, type PriceControl } from '../request/set-valuation.dto';

export class ItemValuationResponseDto {
  @ApiProperty() inventoryItemId: string;
  @ApiProperty() siteId: string;
  @ApiProperty({ enum: PRICE_CONTROLS }) priceControl: PriceControl;
  @ApiPropertyOptional({
    nullable: true,
    type: CurrencyAmountDto,
    description: 'What one stock unit is worth at the site; empty until the item is first received or priced by hand',
  })
  valuationPrice: CurrencyAmountDto | null;
  @ApiProperty({ description: "Whether stock leaves at each batch's own cost instead of the valuation price" })
  valuedPerBatch: boolean;
  @ApiProperty({ type: CurrencyAmountDto, description: 'What the stock on hand is worth' })
  stockValue: CurrencyAmountDto;
}
