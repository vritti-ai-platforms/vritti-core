import type { CompanyCounts } from './companies';

export interface LegalEntityProfile {
  id: string;
  name: string;
  code: string;
  countryCode: string;
  currencyCode: string;
}

export type LegalEntityProfileCounts = CompanyCounts;
