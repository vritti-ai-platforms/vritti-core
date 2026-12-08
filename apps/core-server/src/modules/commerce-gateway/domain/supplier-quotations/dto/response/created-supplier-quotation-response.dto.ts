import { ApiProperty } from '@nestjs/swagger';

export class CreatedSupplierQuotationResponseDto {
  @ApiProperty({ description: 'The new quotation' })
  id: string;

  @ApiProperty({ description: "The supplier's quotation reference", example: 'SBD-Q-0411' })
  quotationNumber: string;
}
