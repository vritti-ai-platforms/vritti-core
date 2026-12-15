import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type StockTransferDocumentType,
  StockTransferDocumentTypeValues,
} from '../../constants/stock-transfer.constants';
import { StockTransferPlanItemResponseDto } from './stock-transfer-plan-item-response.dto';

export class StockTransferIssuePickResponseDto {
  @ApiProperty({ description: 'Stock record (batch at a location) of the supplying site' })
  quantId: string;

  @ApiProperty()
  locationId: string;

  @ApiProperty({ type: String, nullable: true, example: 'Rack A1' })
  locationName: string | null;

  @ApiProperty({ type: String, nullable: true })
  lotId: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'B2026-11' })
  lotNumber: string | null;

  @ApiProperty({ description: 'YYYY-MM-DD', type: String, nullable: true })
  expiryDate: string | null;

  @ApiProperty({ description: 'What it holds beyond what is reserved, in the stock unit', example: 50 })
  availableStockQty: number;

  @ApiProperty({ description: 'What the plan takes from it, earliest expiry first', example: 40 })
  stockQty: number;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Cost per stock unit' })
  unitCost: CurrencyAmountDto;
}

export class StockTransferIssuePlanItemResponseDto {
  @ApiProperty()
  transferItemId: string;

  @ApiProperty({ type: StockTransferPlanItemResponseDto })
  item: StockTransferPlanItemResponseDto;

  @ApiProperty({ description: 'What is left to issue, in the stock unit', example: 40 })
  remainingStockQty: number;

  @ApiProperty({ type: [StockTransferIssuePickResponseDto], description: 'Every batch with free stock, FEFO' })
  picks: StockTransferIssuePickResponseDto[];
}

export class StockTransferIssuePlanResponseDto {
  @ApiProperty({ type: [StockTransferIssuePlanItemResponseDto] })
  items: StockTransferIssuePlanItemResponseDto[];

  @ApiProperty({ enum: Object.values(StockTransferDocumentTypeValues) })
  documentType: StockTransferDocumentType;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What the planned picks are worth at cost' })
  valueAtCost: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: "The sending state's e-way bill threshold" })
  eWayBillThreshold: CurrencyAmountDto;

  @ApiProperty({
    description: 'Whether the planned picks at cost reach it; a tax invoice is checked against its total once raised',
  })
  eWayBillRequiredAtCost: boolean;
}
