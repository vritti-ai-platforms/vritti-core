import { ApiProperty } from '@nestjs/swagger';

export class UomDimensionBaseUnitResponseDto {
  @ApiProperty({ description: 'UOM ID' })
  id: string;

  @ApiProperty({ description: 'Unit name', example: 'Kilogram' })
  name: string;

  @ApiProperty({ description: 'Unit symbol', example: 'kg' })
  symbol: string;
}
