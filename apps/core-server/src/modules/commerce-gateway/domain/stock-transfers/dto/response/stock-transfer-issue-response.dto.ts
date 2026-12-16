import { ApiProperty } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type StockTransferDocumentType,
  StockTransferDocumentTypeValues,
} from '../../constants/stock-transfer.constants';
import {
  StockTransferIssueReversalResponseDto,
  StockTransferSalesInvoiceResponseDto,
} from './stock-transfer-issue-table-response.dto';
import { StockTransferSiteResponseDto } from './stock-transfer-site-response.dto';

export class StockTransferTransportDocumentResponseDto {
  @ApiProperty({ description: 'The document, as named by the rule it was issued under', example: 'E-way bill' })
  name: string;

  @ApiProperty({ example: '341012345678' })
  number: string;

  @ApiProperty({ description: 'YYYY-MM-DD' })
  date: string;

  @ApiProperty({ type: String, nullable: true })
  validUntil: string | null;

  @ApiProperty({ type: String, nullable: true })
  vehicleNumber: string | null;

  @ApiProperty({ type: String, nullable: true })
  transporterName: string | null;

  @ApiProperty({ type: String, nullable: true })
  transporterId: string | null;

  @ApiProperty({ type: Number, nullable: true })
  distanceKm: number | null;
}

export class StockTransferIssueLineResponseDto {
  @ApiProperty({ description: 'Issue line ID' })
  id: string;

  @ApiProperty()
  inventoryItemId: string;

  @ApiProperty({ example: 'Paracetamol 500mg' })
  inventoryItemName: string;

  @ApiProperty({ example: 'para-500' })
  sku: string;

  @ApiProperty({
    description: "The item's commodity code (HS or a national tariff code); null when it has none",
    example: '30049099',
    type: String,
    nullable: true,
  })
  commodityCode: string | null;

  @ApiProperty({ example: 'tab' })
  stockUomSymbol: string;

  @ApiProperty({
    description: "The supplying site's location it left from; null where the receiving site reads it",
    type: String,
    nullable: true,
  })
  locationName: string | null;

  @ApiProperty({ type: String, nullable: true })
  lotNumber: string | null;

  @ApiProperty({ description: 'YYYY-MM-DD', type: String, nullable: true })
  expiryDate: string | null;

  @ApiProperty({ description: 'Quantity issued, in the stock unit', example: 40 })
  stockQty: number;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Cost per stock unit' })
  unitCost: CurrencyAmountDto;

  @ApiProperty({
    type: CurrencyAmountDto,
    nullable: true,
    description: 'Price per stock unit sold to another legal entity: the cost plus the markup; null within one',
  })
  unitPrice: CurrencyAmountDto | null;
}

export class StockTransferIssueTransferResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'ST-202612-0001' })
  transferNumber: string;
}

export class StockTransferIssueResponseDto {
  @ApiProperty({ description: 'Issue ID' })
  id: string;

  @ApiProperty({ example: 'STI-202612-0001' })
  issueNumber: string;

  @ApiProperty({ type: StockTransferIssueTransferResponseDto })
  transfer: StockTransferIssueTransferResponseDto;

  @ApiProperty({ type: StockTransferSiteResponseDto, description: 'The site that issued it' })
  supplyingSite: StockTransferSiteResponseDto;

  @ApiProperty({ type: StockTransferSiteResponseDto, description: 'The site it is sent to' })
  receivingSite: StockTransferSiteResponseDto;

  @ApiProperty({ description: 'YYYY-MM-DD' })
  issueDate: string;

  @ApiProperty({ enum: Object.values(StockTransferDocumentTypeValues) })
  documentType: StockTransferDocumentType;

  @ApiProperty({ type: CurrencyAmountDto })
  valueAtCost: CurrencyAmountDto;

  @ApiProperty({ type: StockTransferTransportDocumentResponseDto, nullable: true })
  transportDocument: StockTransferTransportDocumentResponseDto | null;

  @ApiProperty({ type: StockTransferSalesInvoiceResponseDto, nullable: true })
  salesInvoice: StockTransferSalesInvoiceResponseDto | null;

  @ApiProperty({
    type: StockTransferIssueReversalResponseDto,
    nullable: true,
    description: 'When and why the issue was taken back; null while it stands',
  })
  reversal: StockTransferIssueReversalResponseDto | null;

  @ApiProperty({ type: AddressDto, description: "The supplying site's address, as issued" })
  senderAddress: AddressDto;

  @ApiProperty({ type: AddressDto, description: "The receiving site's address, as issued" })
  receiverAddress: AddressDto;

  @ApiProperty()
  postedAt: string;

  @ApiProperty()
  createdAt: string;

  @ApiProperty({ type: [StockTransferIssueLineResponseDto] })
  lines: StockTransferIssueLineResponseDto[];
}
