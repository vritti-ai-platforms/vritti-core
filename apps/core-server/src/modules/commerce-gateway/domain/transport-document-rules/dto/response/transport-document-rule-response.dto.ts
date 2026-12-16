import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class TransportDocumentRuleJurisdictionResponseDto {
  @ApiProperty({ description: 'Tax jurisdiction ID' })
  id: string;

  @ApiProperty({ example: 'Telangana' })
  name: string;
}

export class TransportDocumentRuleResponseDto {
  @ApiProperty({ description: 'Rule ID' })
  id: string;

  @ApiProperty({ description: 'The country goods are sent from', example: 'IN' })
  countryCode: string;

  @ApiProperty({
    type: TransportDocumentRuleJurisdictionResponseDto,
    nullable: true,
    description: 'The region it is for; null for the whole country',
  })
  jurisdiction: TransportDocumentRuleJurisdictionResponseDto | null;

  @ApiProperty({ example: 'E-way bill' })
  documentName: string;

  @ApiProperty({ type: CurrencyAmountDto })
  threshold: CurrencyAmountDto;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class CreatedTransportDocumentRuleResponseDto {
  @ApiProperty({ description: 'The new rule' })
  id: string;
}
