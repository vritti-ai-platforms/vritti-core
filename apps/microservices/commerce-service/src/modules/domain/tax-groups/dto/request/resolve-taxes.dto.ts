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
  originJurisdictionId: string | null;
  placeOfSupplyJurisdictionId: string | null;
  lines: ResolveTaxesLineInput[];
}

export interface LoadTaxRulesInput {
  countryCode: string;
  taxDate: string;
  // The classes to read the rules of; left out for every class
  taxClassIds?: string[];
}
