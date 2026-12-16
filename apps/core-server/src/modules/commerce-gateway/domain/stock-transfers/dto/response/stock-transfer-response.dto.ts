import { ApiProperty } from '@nestjs/swagger';
import { type StockTransferStatus, StockTransferStatusValues } from '../../constants/stock-transfer.constants';
import { StockTransferProgressResponseDto } from './stock-transfer-progress-response.dto';
import {
  StockTransferPartySiteResponseDto,
  StockTransferPurchasingOrganizationResponseDto,
  StockTransferSupplierResponseDto,
} from './stock-transfer-site-response.dto';

export class StockTransferPaymentTermResponseDto {
  @ApiProperty({ description: 'Payment term ID' })
  id: string;

  @ApiProperty({ description: 'Payment term name', example: 'Net 30' })
  name: string;
}

export class StockTransferIntercompanyResponseDto {
  @ApiProperty({ description: 'Markup on cost, in percent, the stock is sold at', example: 5 })
  markupPercent: number;

  @ApiProperty({
    type: StockTransferPaymentTermResponseDto,
    description: "The supplying legal entity's invoices fall due on",
  })
  paymentTerm: StockTransferPaymentTermResponseDto;
}

export class StockTransferResponseDto {
  @ApiProperty({ description: 'Stock transfer ID' })
  id: string;

  @ApiProperty({ description: 'Transfer number', example: 'ST-202612-0001' })
  transferNumber: string;

  @ApiProperty({ enum: Object.values(StockTransferStatusValues) })
  status: StockTransferStatus;

  @ApiProperty({ type: StockTransferSupplierResponseDto, description: 'The internal supplier' })
  supplier: StockTransferSupplierResponseDto;

  @ApiProperty({ type: StockTransferPartySiteResponseDto, description: 'The site the stock comes from' })
  supplyingSite: StockTransferPartySiteResponseDto;

  @ApiProperty({ type: StockTransferPartySiteResponseDto, description: 'The site that raised it and receives it' })
  receivingSite: StockTransferPartySiteResponseDto;

  @ApiProperty({ type: StockTransferPurchasingOrganizationResponseDto, description: 'Bought through' })
  purchasingOrganization: StockTransferPurchasingOrganizationResponseDto;

  @ApiProperty({
    type: StockTransferIntercompanyResponseDto,
    nullable: true,
    description:
      'Between legal entities: the markup and payment term taken from the receiving legal entity when the transfer was requested; null within one legal entity or before the request',
  })
  intercompany: StockTransferIntercompanyResponseDto | null;

  @ApiProperty({ type: String, nullable: true })
  notes: string | null;

  @ApiProperty({ description: 'Why it was cancelled', type: String, nullable: true })
  cancelReason: string | null;

  @ApiProperty({ description: 'Number of items', example: 4 })
  itemCount: number;

  @ApiProperty({ type: StockTransferProgressResponseDto })
  progress: StockTransferProgressResponseDto;

  @ApiProperty({ type: String, nullable: true })
  requestedAt: string | null;

  @ApiProperty({ type: String, nullable: true })
  completedAt: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancelledAt: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}
