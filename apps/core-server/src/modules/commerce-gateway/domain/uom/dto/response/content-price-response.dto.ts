import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class ContentPriceResponseDto {
  @ApiProperty({ type: CurrencyAmountDto, description: 'What one unit of the content costs' })
  unitPrice: CurrencyAmountDto;

  @ApiProperty({ description: 'Symbol of the unit the content is measured in', example: 'kg fat' })
  uomSymbol: string;
}
