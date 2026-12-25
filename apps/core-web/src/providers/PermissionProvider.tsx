import type {
  AssignedLegalEntity,
  AssignedPurchasingOrg,
  AssignedRole,
  AssignedSalesOrg,
  AssignedSite,
} from '@services/permissions.service';
import { type ActiveWorkspace, extractWorkspaceFromPath, type WorkspaceKind, workspacePath } from '@utils/workspace';
import type { PermissionFeature, ScopeType, ServiceCode } from '@vritti/platform/catalog';
import {
  FeatureRoutesProvider,
  type FeatureRoutesValue,
  featureRoutePrefixes,
  OrgContextProvider,
  type OrgContextValue,
  type PlatformPermission,
  PlatformPermissionProvider,
} from '@vritti/platform-ui';
import { useTheme } from '@vritti/quantum-ui/hooks';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';

interface PermissionContextValue {
  sites: AssignedSite[];
  legalEntities: AssignedLegalEntity[];
  purchasingOrganizations: AssignedPurchasingOrg[];
  salesOrganizations: AssignedSalesOrg[];
  assignments: AssignedRole[];
  workspace: ActiveWorkspace | null;
  selectWorkspace: (workspace: ActiveWorkspace) => void;
  selectedSiteId: string | null;
  selectSite: (siteId: string) => void;
  features: PermissionFeature[];
  isLoadingSites: boolean;
  isLoadingPermissions: boolean;
}

export const LAST_SITE_STORAGE_KEY = 'vritti_last_site_id';
export const LAST_WORKSPACE_STORAGE_KEY = 'vritti_last_workspace';

const PermissionContext = createContext<PermissionContextValue>({
  sites: [],
  legalEntities: [],
  purchasingOrganizations: [],
  salesOrganizations: [],
  assignments: [],
  workspace: null,
  selectWorkspace: () => {},
  selectedSiteId: null,
  selectSite: () => {},
  features: [],
  isLoadingSites: false,
  isLoadingPermissions: false,
});

const DENY: PlatformPermission = Object.freeze({
  granted: false,
  locked: false,
  reason: null,
  unlockPlans: [],
  missingServices: [],
  available: false,
  featureName: null,
  workspaceLabel: null,
  workspaceScope: null,
});

// The active workspace, carried onto every result so a WORKSPACE lock can name where it applies
interface WorkspaceIdentity {
  label: string | null;
  scope: ScopeType | null;
}

const NO_WORKSPACE: WorkspaceIdentity = { label: null, scope: null };

// Builds a granted result, deriving `available` (granted && !locked) so it's always consistent
function grant(
  workspace: WorkspaceIdentity,
  locked: boolean,
  reason: PlatformPermission['reason'],
  unlockPlans: string[],
  featureName: string,
  missingServices: ServiceCode[] = [],
): PlatformPermission {
  return {
    granted: true,
    locked,
    reason,
    unlockPlans,
    missingServices,
    available: !locked,
    featureName,
    workspaceLabel: workspace.label,
    workspaceScope: workspace.scope,
  };
}

// Denied but the feature is known — carries its name so messages can stay feature-specific
function deny(featureName: string): PlatformPermission {
  return { ...DENY, featureName };
}

// The workspace scope is part of the permission identity (scope.feature.permission). Each workspace
// resolves exactly one scope, so a code must carry THIS workspace's scope prefix — a code prefixed
// with a different scope (le.uom.view checked in an org workspace) must NOT match. Codes with no
// scope prefix are treated as legacy/unscoped for the transition.
const KIND_SCOPE_PREFIX: Record<WorkspaceKind, string> = {
  site: 'site.',
  salesOrg: 'sales-org.',
  purchasingOrg: 'purchasing-org.',
  le: 'le.',
  org: 'org.',
};

const SCOPE_PREFIXES = Object.values(KIND_SCOPE_PREFIX);

const KIND_SCOPE: Record<WorkspaceKind, ScopeType> = {
  site: 'SITE',
  salesOrg: 'SALES_ORG',
  purchasingOrg: 'PURCHASING_ORG',
  le: 'LE',
  org: 'ORG',
};

// Resolves a "[scope.]feature.permission" code against the active workspace's resolved features
function buildGate(
  features: PermissionFeature[],
  workspaceScopePrefix: string | null,
  workspace: WorkspaceIdentity,
): (code: string) => PlatformPermission {
  return (rawCode) => {
    const carriedScope = SCOPE_PREFIXES.find((p) => rawCode.startsWith(p));
    // A code carrying a scope other than this workspace's belongs to a different scope — deny it.
    if (carriedScope && carriedScope !== workspaceScopePrefix) return DENY;
    const code = carriedScope ? rawCode.slice(carriedScope.length) : rawCode;
    const dotIndex = code.indexOf('.');
    const featureCode = dotIndex === -1 ? code : code.slice(0, dotIndex);
    const permissionCode = dotIndex === -1 ? null : code.slice(dotIndex + 1);
    const feature = features.find((f) => f.code === featureCode);
    if (!feature) return DENY;
    if (!permissionCode)
      return grant(
        workspace,
        feature.locked,
        feature.lockReason,
        feature.unlockPlans,
        feature.name,
        feature.missingServices,
      );
    if (!feature.permissions.includes(permissionCode)) return deny(feature.name);
    if (feature.locked)
      return grant(workspace, true, feature.lockReason, feature.unlockPlans, feature.name, feature.missingServices);
    const permissionLock = feature.lockedPermissions.find((p) => p.code === permissionCode);
    if (permissionLock)
      return grant(
        workspace,
        true,
        permissionLock.reason,
        permissionLock.unlockPlans,
        feature.name,
        permissionLock.missingServices,
      );
    return grant(workspace, false, null, [], feature.name);
  };
}

// Provides workspace selection and resolved permissions to the app
export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { theme } = useTheme();
  const {
    org,
    sites,
    legalEntities,
    purchasingOrganizations,
    salesOrganizations,
    assignments,
    featuresBySiteId,
    featuresByPurchasingOrgId,
    featuresBySalesOrgId,
    featuresByLeId,
    orgFeatures,
    isLoading,
  } = useAuth();
  const location = useLocation();

  // Derive the active workspace from the URL
  const urlWorkspace = useMemo(() => extractWorkspaceFromPath(location.pathname), [location.pathname]);
  const [workspace, setWorkspace] = useState<ActiveWorkspace | null>(urlWorkspace);

  // Sync with URL changes — clears when navigating back to workspace selection
  useEffect(() => {
    setWorkspace(urlWorkspace);
  }, [urlWorkspace]);

  // Store org ID in localStorage for commerce-mf and the axios onRequest hook (/org → x-org-id) to read
  useEffect(() => {
    if (org?.id) localStorage.setItem('vritti_org_id', org.id);
  }, [org?.id]);

  // Features arrive in the SSE auth-state payload (AuthProvider), keyed by workspace kind
  const features = useMemo<PermissionFeature[]>(() => {
    if (!workspace) return [];
    if (workspace.kind === 'org') return orgFeatures;
    if (!workspace.id) return [];
    if (workspace.kind === 'site') return featuresBySiteId[workspace.id] ?? [];
    if (workspace.kind === 'purchasingOrg') return featuresByPurchasingOrgId[workspace.id] ?? [];
    if (workspace.kind === 'salesOrg') return featuresBySalesOrgId[workspace.id] ?? [];
    return featuresByLeId[workspace.id] ?? [];
  }, [workspace, featuresBySiteId, featuresByPurchasingOrgId, featuresBySalesOrgId, featuresByLeId, orgFeatures]);

  const selectWorkspace = useCallback((next: ActiveWorkspace) => {
    setWorkspace(next);
    localStorage.setItem(LAST_WORKSPACE_STORAGE_KEY, JSON.stringify(next));
    if (next.kind === 'site' && next.id) localStorage.setItem(LAST_SITE_STORAGE_KEY, next.id);
  }, []);

  const selectSite = useCallback((siteId: string) => selectWorkspace({ kind: 'site', id: siteId }), [selectWorkspace]);

  const selectedSiteId = workspace?.kind === 'site' ? workspace.id : null;

  const contextValue = useMemo<PermissionContextValue>(
    () => ({
      sites,
      legalEntities,
      purchasingOrganizations,
      salesOrganizations,
      assignments,
      workspace,
      selectWorkspace,
      selectedSiteId,
      selectSite,
      features,
      isLoadingSites: isLoading,
      isLoadingPermissions: isLoading,
    }),
    [
      sites,
      legalEntities,
      purchasingOrganizations,
      salesOrganizations,
      assignments,
      workspace,
      selectWorkspace,
      selectedSiteId,
      selectSite,
      features,
      isLoading,
    ],
  );

  // The active workspace's own name, so a WORKSPACE lock reads "Not enabled for Acme Pharma" rather
  // than naming a scope the user never chose. Same resolve the workspace switcher does in TopBar.
  const workspaceIdentity = useMemo<WorkspaceIdentity>(() => {
    if (!workspace) return NO_WORKSPACE;
    const scope = KIND_SCOPE[workspace.kind];
    if (workspace.kind === 'org') return { label: org?.name ?? null, scope };
    if (workspace.kind === 'site') return { label: sites.find((s) => s.id === workspace.id)?.name ?? null, scope };
    if (workspace.kind === 'purchasingOrg')
      return { label: purchasingOrganizations.find((po) => po.id === workspace.id)?.name ?? null, scope };
    if (workspace.kind === 'salesOrg')
      return { label: salesOrganizations.find((so) => so.id === workspace.id)?.name ?? null, scope };
    return { label: legalEntities.find((le) => le.id === workspace.id)?.name ?? null, scope };
  }, [workspace, org, sites, purchasingOrganizations, salesOrganizations, legalEntities]);

  const gate = useMemo(
    () => buildGate(features, workspace ? KIND_SCOPE_PREFIX[workspace.kind] : null, workspaceIdentity),
    [features, workspace, workspaceIdentity],
  );

  // Published to federated remotes so they read the org (and its git namespace) from the auth stream
  // instead of refetching it — see quantum-ui/lib/context/OrgContext.tsx
  const orgContextValue = useMemo<OrgContextValue>(
    () => ({
      id: org?.id ?? null,
      name: org?.name ?? null,
      subdomain: org?.subdomain ?? null,
      logoUrl: (theme === 'dark' ? org?.logoDarkUrl : org?.logoLightUrl) ?? null,
      services: org?.services ?? [],
    }),
    [org, theme],
  );

  // Published to federated remotes so a link to another feature resolves its path from the catalog, by feature code
  const featureRoutesValue = useMemo<FeatureRoutesValue>(
    () => ({
      workspaceBase: workspace?.id ? workspacePath(workspace.kind, workspace.id) : null,
      routePrefixes: featureRoutePrefixes(features),
    }),
    [workspace, features],
  );

  return (
    <PermissionContext.Provider value={contextValue}>
      <OrgContextProvider value={orgContextValue}>
        <FeatureRoutesProvider value={featureRoutesValue}>
          <PlatformPermissionProvider value={gate}>{children}</PlatformPermissionProvider>
        </FeatureRoutesProvider>
      </OrgContextProvider>
    </PermissionContext.Provider>
  );
};

// Hook to access workspace + permission state — must be used within PermissionProvider
export function usePermissionContext(): PermissionContextValue {
  return useContext(PermissionContext);
}
