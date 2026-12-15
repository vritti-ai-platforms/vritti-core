import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';

export class StockTransferReceiptRowResponseDto {
  @ApiProperty({ description: 'Receipt ID; a write-off is a receipt of written-off lines' })
  id: string;

  @ApiProperty({ description: 'Receipt number', example: 'STR-202612-0001' })
  receiptNumber: string;

  @ApiProperty({ description: 'Receipt date (YYYY-MM-DD)', example: '2026-12-16' })
  receiptDate: string;

  @ApiProperty({ description: 'Number of lines', example: 2 })
  lineCount: number;

  @ApiProperty()
  createdAt: string;
}

export class StockTransferReceiptTableResponseDto extends TableResponseDto<StockTransferReceiptRowResponseDto> {
  @ApiProperty({ type: [StockTransferReceiptRowResponseDto] })
  declare result: StockTransferReceiptRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
