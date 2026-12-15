import { ApiProperty } from '@nestjs/swagger';
import { StockTransferPlanItemResponseDto } from './stock-transfer-plan-item-response.dto';

export class StockTransferReceiptPlanLineResponseDto {
  @ApiProperty({ description: 'Issue line (batch) still on its way' })
  issueLineId: string;

  @ApiProperty({ example: 'STI-202612-0001' })
  issueNumber: string;

  @ApiProperty({ type: StockTransferPlanItemResponseDto })
  item: StockTransferPlanItemResponseDto;

  @ApiProperty({ type: String, nullable: true })
  lotNumber: string | null;

  @ApiProperty({ description: 'YYYY-MM-DD', type: String, nullable: true })
  expiryDate: string | null;

  @ApiProperty({ description: 'Issued less received and written off, in the stock unit', example: 20 })
  inTransitStockQty: number;
}
