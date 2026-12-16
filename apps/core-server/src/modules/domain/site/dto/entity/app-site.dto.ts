import type { Address } from '@vritti/api-sdk/address';
import type { SiteType } from '@/db/schema';

export interface AppSiteRow {
  id: string;
  code: string;
  name: string;
  type: SiteType;
  timezone: string;
  legalEntityId: string;
  currencyCode: string;
  sortOrder: number;
  address: Address | null;
}
