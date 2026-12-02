import { ApiProperty } from '@nestjs/swagger';

export class CreatedSupplierLeEnrollmentResponseDto {
  @ApiProperty({ description: "The supplier's new legal-entity record" })
  id: string;

  @ApiProperty({ description: 'The supplier enrolled' })
  supplierId: string;
}
