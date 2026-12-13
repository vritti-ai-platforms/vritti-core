import type { CompanyCounts } from './companies';

export interface EntityDetails {
  id: string;
  name: string;
  code: string;
  countryCode: string;
  currencyCode: string;
}

export type EntityDetailsCounts = CompanyCounts;
