import type { ChangedRecord } from '@vritti/platform/activity';
import type { PermissionFeature } from '@vritti/platform/licensing';
import type { AuthResponseDto } from '../dto/response/auth-response.dto';

// What a signed-in user may view in each workspace they are assigned to, as `feature.permission`
export interface RecordAccess {
  organization: Set<string>;
  sites: Map<string, Set<string>>;
  legalEntities: Map<string, Set<string>>;
  purchasingOrganizations: Map<string, Set<string>>;
  salesOrganizations: Map<string, Set<string>>;
}

type GrantedFeature = Pick<PermissionFeature, 'code' | 'permissions' | 'locked'> & {
  lockedPermissions: { code: string }[];
};

// Reads what a user may view from the sign-in state their client gets, leaving out what their plan locks
export function recordAccessOf(state: AuthResponseDto): RecordAccess {
  const granted = (features: GrantedFeature[] = []) =>
    new Set(
      features
        .filter((feature) => !feature.locked)
        .flatMap(({ code, permissions, lockedPermissions }) =>
          permissions
            .filter((permission) => !lockedPermissions.some((locked) => locked.code === permission))
            .map((permission) => `${code}.${permission}`),
        ),
    );
  const byWorkspace = (features: Record<string, GrantedFeature[]> = {}) =>
    new Map(Object.entries(features).map(([id, list]) => [id, granted(list)]));

  return {
    organization: granted(state.orgFeatures),
    sites: byWorkspace(state.featuresBySiteId),
    legalEntities: byWorkspace(state.featuresByLeId),
    purchasingOrganizations: byWorkspace(state.featuresByPurchasingOrgId),
    salesOrganizations: byWorkspace(state.featuresBySalesOrgId),
  };
}

// Whether a user may view a record in a workspace it belongs to. The organization reads every record, and every workspace
// reads the organization's own
export function mayViewRecord(access: RecordAccess, permission: string, record: ChangedRecord): boolean {
  const { siteId, legalEntityId, purchasingOrganizationId } = record;
  const { organization, sites, legalEntities, purchasingOrganizations, salesOrganizations } = access;

  const isOrganizations = siteId === null && legalEntityId === null && purchasingOrganizationId === null;
  const workspaces = isOrganizations
    ? [sites, legalEntities, purchasingOrganizations, salesOrganizations].flatMap((kind) => [...kind.values()])
    : [
        siteId !== null && sites.get(siteId),
        legalEntityId !== null && legalEntities.get(legalEntityId),
        purchasingOrganizationId !== null && purchasingOrganizations.get(purchasingOrganizationId),
      ];

  return [organization, ...workspaces].some((granted) => (granted ? granted.has(permission) : false));
}
