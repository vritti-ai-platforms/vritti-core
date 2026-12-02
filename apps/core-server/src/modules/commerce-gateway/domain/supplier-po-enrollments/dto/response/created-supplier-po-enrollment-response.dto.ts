import { ApiProperty } from '@nestjs/swagger';

export class CreatedSupplierPoEnrollmentResponseDto {
  @ApiProperty({ description: "The supplier's new purchasing organization record" })
  id: string;
}
