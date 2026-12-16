import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type StockTransferDocumentType,
  StockTransferDocumentTypeValues,
} from '../../constants/stock-transfer.constants';

export class StockTransferSalesInvoiceResponseDto {
  @ApiProperty({ description: 'Sales invoice ID' })
  id: string;

  @ApiProperty({ description: 'Invoice number', example: 'ST/26-27/00001' })
  invoiceNumber: string;
}

export class StockTransferIssueReversalResponseDto {
  @ApiProperty({ description: 'ISO timestamp the issue was taken back' })
  reversedAt: string;

  @ApiProperty({ description: 'Why it was taken back', example: 'Sent by mistake' })
  reason: string;
}

export class StockTransferIssueRowResponseDto {
  @ApiProperty({ description: 'Issue ID' })
  id: string;

  @ApiProperty({ description: 'Issue number', example: 'STI-202612-0001' })
  issueNumber: string;

  @ApiProperty({ description: 'Issue date (YYYY-MM-DD)', example: '2026-12-15' })
  issueDate: string;

  @ApiProperty({
    description: 'DELIVERY_NOTE between sites under one tax registration; TAX_INVOICE between two',
    enum: Object.values(StockTransferDocumentTypeValues),
  })
  documentType: StockTransferDocumentType;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What the issued stock is worth at cost' })
  valueAtCost: CurrencyAmountDto;

  @ApiProperty({
    description: 'Number of the transport document it travelled with; null when none was needed',
    type: String,
    nullable: true,
    example: '341012345678',
  })
  transportDocumentNumber: string | null;

  @ApiProperty({
    type: StockTransferSalesInvoiceResponseDto,
    nullable: true,
    description: 'The tax invoice raised for it; null for a delivery note',
  })
  salesInvoice: StockTransferSalesInvoiceResponseDto | null;

  @ApiProperty({
    type: StockTransferIssueReversalResponseDto,
    nullable: true,
    description: 'When and why the issue was taken back before anything of it arrived; null while it stands',
  })
  reversal: StockTransferIssueReversalResponseDto | null;

  @ApiProperty({ description: 'Number of batches issued', example: 3 })
  lineCount: number;

  @ApiProperty()
  createdAt: string;
}

export class StockTransferIssueTableResponseDto extends TableResponseDto<StockTransferIssueRowResponseDto> {
  @ApiProperty({ type: [StockTransferIssueRowResponseDto] })
  declare result: StockTransferIssueRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
