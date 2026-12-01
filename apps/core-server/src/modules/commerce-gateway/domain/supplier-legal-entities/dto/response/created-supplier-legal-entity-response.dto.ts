import { ApiProperty } from '@nestjs/swagger';

export class CreatedSupplierLegalEntityResponseDto {
  @ApiProperty({ description: "The supplier's new legal-entity record" })
  id: string;

  @ApiProperty({ description: 'The supplier extended' })
  supplierId: string;
}
