import { ApiProperty } from '@nestjs/swagger';

export class StockTransferCountsResponseDto {
  @ApiProperty({ description: 'Items on the transfer', example: 4 })
  items: number;

  @ApiProperty({ description: 'Issues made against it', example: 2 })
  issues: number;

  @ApiProperty({ description: 'Receipts and write-offs posted against it', example: 1 })
  receipts: number;
}
