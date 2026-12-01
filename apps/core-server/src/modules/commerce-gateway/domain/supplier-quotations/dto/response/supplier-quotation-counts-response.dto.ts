import { ApiProperty } from '@nestjs/swagger';

export class SupplierQuotationCountsResponseDto {
  @ApiProperty({ description: "The quotation's lines", example: 6 })
  itemCount: number;
}
