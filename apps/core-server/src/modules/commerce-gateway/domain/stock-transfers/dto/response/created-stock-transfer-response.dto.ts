import { ApiProperty } from '@nestjs/swagger';
import {
  type StockTransferDocumentType,
  StockTransferDocumentTypeValues,
} from '../../constants/stock-transfer.constants';

export class CreatedStockTransferResponseDto {
  @ApiProperty({ description: 'The new transfer' })
  id: string;

  @ApiProperty({ example: 'ST-202612-0001' })
  transferNumber: string;
}

export class CreatedStockTransferItemResponseDto {
  @ApiProperty({ description: 'The new transfer item' })
  id: string;
}

export class CreatedStockTransferIssueResponseDto {
  @ApiProperty({ description: 'The new issue' })
  id: string;

  @ApiProperty({ example: 'STI-202612-0001' })
  issueNumber: string;

  @ApiProperty({ enum: Object.values(StockTransferDocumentTypeValues) })
  documentType: StockTransferDocumentType;

  @ApiProperty({ description: 'The tax invoice raised for it; null for a delivery note', type: String, nullable: true })
  salesInvoiceId: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'ST/26-27/00001' })
  salesInvoiceNumber: string | null;
}

export class CreatedStockTransferReceiptResponseDto {
  @ApiProperty({ description: 'The new receipt (or write-off)' })
  id: string;

  @ApiProperty({ example: 'STR-202612-0001' })
  receiptNumber: string;
}
