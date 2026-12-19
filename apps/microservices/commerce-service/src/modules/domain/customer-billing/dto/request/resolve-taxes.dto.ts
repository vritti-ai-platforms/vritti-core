import type { CurrencyCode } from '@vritti/api-sdk/money';

export interface ResolveTaxesLineInput {
  inventoryItemId: string;
  itemName: string;
  taxClassId: string | null;
  unitPrice: bigint;
  taxableValue: bigint;
}

export interface ResolveTaxesInput {
  countryCode: string;
  taxDate: string;
  currencyCode: CurrencyCode;
  placeOfSupplyJurisdictionId: string | null;
  sameJurisdiction: boolean;
  lines: ResolveTaxesLineInput[];
}
