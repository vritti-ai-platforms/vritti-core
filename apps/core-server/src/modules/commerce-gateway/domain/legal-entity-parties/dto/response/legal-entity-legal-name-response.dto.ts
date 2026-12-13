import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LegalEntityLegalNameResponseDto {
  @ApiProperty() legalEntityId: string;
  @ApiPropertyOptional({ example: 'Acme Retail Private Limited', nullable: true }) legalName: string | null;
}
