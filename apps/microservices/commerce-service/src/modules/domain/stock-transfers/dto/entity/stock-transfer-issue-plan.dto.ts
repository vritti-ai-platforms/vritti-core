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

export type StockTransferIssuePlanTransportDocumentDto = {
  name: string;
  threshold: CurrencyAmountDto;
  // Whether the planned picks at cost reach it; a tax invoice is checked against its total once it is raised
  requiredAtCost: boolean;
};

export class StockTransferIssuePlanDto {
  items: StockTransferIssuePlanItemDto[];
  documentType: StockTransferDocumentType;
  // What the planned picks are worth at cost
  valueAtCost: CurrencyAmountDto;
  // To another legal entity: the markup on cost and what the planned picks are sold at before tax; null within one
  transferMarkupPercent: number | null;
  valueAtTransferPrice: CurrencyAmountDto | null;
  // The document goods sent from the supplying site's region travel with above a value; null where none is required
  transportDocument: StockTransferIssuePlanTransportDocumentDto | null;
}
