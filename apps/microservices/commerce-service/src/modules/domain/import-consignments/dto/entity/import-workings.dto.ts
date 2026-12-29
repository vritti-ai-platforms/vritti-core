import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { ImportChargeKind, ImportIssue } from '@/db/schema';

export class ImportWorkedLineDto {
  lineId: string;
  inventoryItemName: string;
  goodsValue: CurrencyAmountDto | null;
  freight: CurrencyAmountDto | null;
  insurance: CurrencyAmountDto | null;
  customsValue: CurrencyAmountDto | null;
  // What the line bears in all: the charges that do not come back, and its share of the consignment's own costs
  duty: CurrencyAmountDto | null;
  recoverableTax: CurrencyAmountDto | null;
  costs: CurrencyAmountDto | null;
  // What stock already took of duty and costs
  landed: CurrencyAmountDto;
}

export class ImportWorkedChargeDto {
  code: string;
  name: string;
  kind: ImportChargeKind;
  isRecoverable: boolean;
  amount: CurrencyAmountDto | null;
}

// How a consignment's duty and costs work out: as customs assessed them, else as worked out from the import rules
export class ImportWorkingsDto {
  isAssessed: boolean;
  onDate: string;
  currencyCode: string;
  // What each currency its goods were bought in is worth in the consignment's
  rates: Record<string, { fromUnits: number; toUnits: number }>;
  // The currencies a rate is still missing from
  missingRates: string[];
  customsValue: CurrencyAmountDto | null;
  duty: CurrencyAmountDto | null;
  recoverableTax: CurrencyAmountDto | null;
  costs: CurrencyAmountDto | null;
  landed: CurrencyAmountDto;
  charges: ImportWorkedChargeDto[];
  lines: ImportWorkedLineDto[];
  issues: ImportIssue[];
}
