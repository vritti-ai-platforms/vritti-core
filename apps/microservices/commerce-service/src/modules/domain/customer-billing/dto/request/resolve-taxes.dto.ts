import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { ResolvedLineTaxes } from '../entity/resolved-taxes.dto';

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

// Works out the tax of an invoice's lines from the organization's tax rules, handed in by whoever raises the invoice
export type ResolveTaxes = (input: ResolveTaxesInput) => Promise<ResolvedLineTaxes[]>;
