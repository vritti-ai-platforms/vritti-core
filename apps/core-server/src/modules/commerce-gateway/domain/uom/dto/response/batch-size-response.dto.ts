import { ApiProperty } from '@nestjs/swagger';

export class BatchSizeResponseDto {
  @ApiProperty({ description: "Symbol of the item's unit that varies by batch", example: 'wheel' })
  uomSymbol: string;

  @ApiProperty({ description: 'How much of that unit was measured', example: 10 })
  uomQty: number;

  @ApiProperty({ description: "What it comes to in the item's stock unit", example: 98.5 })
  primaryUomQty: number;
}
