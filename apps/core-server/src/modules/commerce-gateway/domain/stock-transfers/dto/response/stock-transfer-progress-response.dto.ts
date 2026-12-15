import { ApiProperty } from '@nestjs/swagger';

export class StockTransferProgressResponseDto {
  @ApiProperty({ description: 'Requested, summed over the items in their stock units', example: 120 })
  requestedQty: number;

  @ApiProperty({ description: 'Issued by the supplying site', example: 80 })
  issuedQty: number;

  @ApiProperty({ description: 'Issued and neither received nor written off', example: 20 })
  inTransitQty: number;

  @ApiProperty({ description: 'Received at the receiving site', example: 58 })
  receivedQty: number;

  @ApiProperty({ description: 'Written off on the way', example: 2 })
  writtenOffQty: number;

  @ApiProperty({ description: 'Cancelled before it was issued', example: 10 })
  cancelledQty: number;
}
