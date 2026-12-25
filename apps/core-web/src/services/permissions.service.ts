import type { PermissionFeature } from '@vritti/platform/catalog';

export interface PermissionsResponse {
  features: PermissionFeature[];
}

export type SiteType = 'OUTLET' | 'WAREHOUSE' | 'PRODUCTION';

export interface AssignedSite {
  id: string;
  name: string;
  code: string | null;
  type: SiteType;
  timezone: string;
  currencyCode: string;
  legalEntityId: string | null;
}

export interface AssignedLegalEntity {
  id: string;
  name: string;
  code: string;
  country: string;
  currencyCode: string;
  taxRegime: string;
  parentId: string | null;
}

export interface AssignedPurchasingOrg {
  id: string;
  name: string;
  code: string;
}

export interface AssignedSalesOrg {
  id: string;
  name: string;
  code: string;
  legalEntityId: string;
}

export interface AssignedRole {
  roleCode: string;
  roleName: string;
  targetType: 'SITE' | 'SALES_ORG' | 'PURCHASING_ORG' | 'LE' | 'ORG';
  targetId: string | null;
}
