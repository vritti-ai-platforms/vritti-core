import { ApiProperty } from '@nestjs/swagger';

export class SupplierQuotationCountsResponseDto {
  @ApiProperty({ description: "The quotation's lines", example: 6 })
  itemCount: number;

  @ApiProperty({ description: "Everything the quotation's posting wrote, created or changed", example: 10 })
  postingChangeCount: number;
}
