export type WorkspaceKind = 'site' | 'group' | 'purchasingOrg' | 'le' | 'org';

export interface ActiveWorkspace {
  kind: WorkspaceKind;
  id: string | null;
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
  groupId: string | null;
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

export interface AssignedSiteGroup {
  id: string;
  name: string;
  code: string;
  parentId: string | null;
}

export interface AssignedPurchasingOrg {
  id: string;
  name: string;
  code: string;
}

export interface AssignedRole {
  roleCode: string;
  roleName: string;
  targetType: 'SITE' | 'SITE_GROUP' | 'PURCHASING_ORG' | 'LE' | 'ORG';
  targetId: string | null;
}

// Mirrors @vritti/api-sdk/catalog-resolver — SERVICE means the org has not provisioned a required
// service; WORKSPACE means the node the user is in (org, LE, purchasing org, group or site) has it switched off
export type LockReason = 'PLAN' | 'WORKSPACE' | 'SERVICE';

export type WorkspaceScope = 'ORG' | 'LE' | 'SITE_GROUP' | 'SITE';

export interface LockedPermission {
  code: string;
  reason: LockReason | null;
  unlockPlans: string[];
}

export interface PermissionFeature {
  code: string;
  name: string;
  lucideIcon: string | null;
  sfSymbol: string;
  materialSymbol: string;
  permissions: string[];
  locked: boolean;
  lockReason: LockReason | null;
  unlockPlans: string[];
  lockedPermissions: LockedPermission[];
  route: {
    microfrontendCode: string;
    exposedModule: string;
    routePrefix: string;
  };
  appCode: string;
  appName: string;
  appIcon: string | null;
}

export interface PermissionsResponse {
  features: PermissionFeature[];
}

export interface PermissionGateResult {
  granted: boolean;
  locked: boolean;
  reason: LockReason | null;
  unlockPlans: string[];
  available: boolean;
  featureName: string | null;
  workspaceLabel: string | null;
  workspaceScope: WorkspaceScope | null;
}

export type PermissionGateFn = (code: string) => PermissionGateResult;
