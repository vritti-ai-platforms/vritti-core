import { ApiProperty } from '@nestjs/swagger';

export class LegalEntityTradeNameResponseDto {
  @ApiProperty() legalEntityId: string;
  @ApiProperty({ example: 'Acme Retail' }) tradeName: string;
}
