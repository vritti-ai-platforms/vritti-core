import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class OutboundDeliveryTransportDocumentResponseDto {
  @ApiProperty({ description: 'The document the rule names', example: 'E-way bill' })
  documentName: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'The value from which the document is needed' })
  threshold: CurrencyAmountDto;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: 'What the outbound delivery carries, at its transfer price',
  })
  value: CurrencyAmountDto;

  @ApiProperty({ description: 'Whether the next delivery needs the document' })
  required: boolean;

  @ApiPropertyOptional({ description: 'The document number recorded for the next delivery', nullable: true })
  number: string | null;

  @ApiPropertyOptional({ description: 'The document date recorded for the next delivery', nullable: true })
  date: string | null;
}
