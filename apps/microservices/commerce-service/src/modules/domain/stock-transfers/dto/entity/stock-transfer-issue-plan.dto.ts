import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { StockTransferDocumentType } from '@/db/schema';
import type { StockTransferPlanItemDto } from './stock-transfer-plan-item.dto';

export class StockTransferIssuePickDto {
  quantId: string;
  locationId: string;
  locationName: string | null;
  lotId: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  // What the quant holds beyond what is reserved
  availableStockQty: number;
  // What the plan takes from it, earliest expiry first
  stockQty: number;
  unitCost: CurrencyAmountDto;
}

export class StockTransferIssuePlanItemDto {
  transferItemId: string;
  item: StockTransferPlanItemDto;
  remainingStockQty: number;
  picks: StockTransferIssuePickDto[];
}

export class StockTransferIssuePlanDto {
  items: StockTransferIssuePlanItemDto[];
  documentType: StockTransferDocumentType;
  // What the planned picks are worth at cost
  valueAtCost: CurrencyAmountDto;
  // The sending state's e-way bill threshold
  eWayBillThreshold: CurrencyAmountDto;
  // Whether the planned picks at cost reach it; a tax invoice is checked against its total once it is raised
  eWayBillRequiredAtCost: boolean;
}
