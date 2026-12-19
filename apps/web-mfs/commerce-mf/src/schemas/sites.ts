export interface SiteOption {
  value: string;
  label: string;
  description?: string;
}

// What a site is, as core keeps it
export const SiteTypeValues = {
  OUTLET: 'OUTLET',
  WAREHOUSE: 'WAREHOUSE',
  PRODUCTION: 'PRODUCTION',
} as const;

export type SiteType = (typeof SiteTypeValues)[keyof typeof SiteTypeValues];

export const SITE_TYPE_LABELS: Record<SiteType, string> = {
  OUTLET: 'Outlet',
  WAREHOUSE: 'Warehouse',
  PRODUCTION: 'Production',
};

export const SITE_TYPE_OPTIONS: { value: SiteType; label: string }[] = Object.values(SiteTypeValues).map((type) => ({
  value: type,
  label: SITE_TYPE_LABELS[type],
}));

// What a site option carries, as select-api/sites returns it
export interface SiteSelectFields {
  type: SiteType;
}

export type SiteSelectSource = 'id' | 'name' | 'code';

export type SiteSelectSort = 'order' | 'name' | 'code';

// The sites select's modes, matching the server's: workspace lists the session workspace's sites, organization every
// site of the organization
export const SitePickerModeValues = {
  WORKSPACE: 'workspace',
  ORGANIZATION: 'organization',
} as const;
