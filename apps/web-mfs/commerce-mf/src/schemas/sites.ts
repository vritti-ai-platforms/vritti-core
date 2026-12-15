export interface SiteOption {
  value: string;
  label: string;
  description?: string;
}

export type SiteSelectSource = 'id' | 'name' | 'code';

export type SiteSelectSort = 'order' | 'name' | 'code';

// The sites select's modes, matching the server's: workspace lists the session workspace's sites, organization every
// site of the organization
export const SitePickerModeValues = {
  WORKSPACE: 'workspace',
  ORGANIZATION: 'organization',
} as const;
