import { ApiProperty } from '@nestjs/swagger';
import { PRICE_CONTROLS, type PriceControl } from '../request/set-valuation.dto';

export class ValuationDefaultResponseDto {
  @ApiProperty({
    enum: PRICE_CONTROLS,
    description: "The price control an item added to the site starts with, set by the site's legal entity",
  })
  defaultPriceControl: PriceControl;
}
