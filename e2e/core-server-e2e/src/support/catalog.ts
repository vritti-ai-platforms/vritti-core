import { createHash } from 'node:crypto';
import * as permissions from '@vritti/commerce-permissions';
import type {
  FeatureUnlocks,
  PlatformBucket,
  ScopeType,
  SnapshotFeature,
  VersionSnapshot,
} from '@vritti/platform/catalog';
import { SNAPSHOT_SCHEMA_VERSION, snapshotFeatureKey } from '@vritti/platform/catalog';

export const BUSINESS = 'test-business';
export const PLAN = 'test-plan';

const SCOPES: Record<string, ScopeType> = {
  org: 'ORG',
  le: 'LE',
  'sales-org': 'SALES_ORG',
  'purchasing-org': 'PURCHASING_ORG',
  site: 'SITE',
};
const PLATFORMS: PlatformBucket[] = ['web', 'mobile'];

export interface PermissionCode {
  scope: ScopeType;
  feature: string;
  action: string;
}

// Reads a full code (org.uom.measures.add) into its scope, feature and action
export function readCode(code: string): PermissionCode {
  const [scope, feature, ...action] = code.split('.');
  return { scope: SCOPES[scope], feature, action: action.join('.') };
}

function codesIn(value: unknown): string[] {
  if (typeof value === 'string') return value.includes('.') ? [value] : [];
  return value && typeof value === 'object' ? Object.values(value).flatMap(codesIn) : [];
}

// Grants codes on every platform a person uses
export function unlocks(codes: string[]): FeatureUnlocks {
  const granted: FeatureUnlocks = {};
  for (const { feature, action } of codes.map(readCode)) {
    granted[feature] ??= Object.fromEntries(PLATFORMS.map((platform) => [platform, []]));
    for (const platform of PLATFORMS) granted[feature][platform]?.push(action);
  }
  return granted;
}

// The commerce screens the browser tests open, as the live catalog links them
const SCREENS: Record<string, string> = { 'org.uom': './Org/UOM' };

// A catalog holding every permission commerce's code names, in one plan: what a user may do is then only their role
export function testCatalog(): { snapshot: VersionSnapshot; hash: string } {
  const codes = [...new Set(codesIn(permissions))];
  const features: Record<string, SnapshotFeature> = {};
  for (const code of codes) {
    const { scope, feature, action } = readCode(code);
    const [workspace] = code.split('.');
    const exposedModule = SCREENS[`${workspace}.${feature}`] ?? './App';
    const microfrontend = { code: 'commerce-mf', name: 'Commerce', exposedModule, routePrefix: feature };
    const key = snapshotFeatureKey(feature, scope);
    features[key] ??= {
      code: feature,
      name: feature,
      lucideIcon: 'box',
      sfSymbol: 'square',
      materialSymbol: 'square',
      scope,
      applicableSiteTypes: [],
      permissions: [],
      microfrontends: { web: microfrontend, mobile: microfrontend },
      requiredServices: [],
      permissionGroups: [],
      apiSurfaces: [],
    };
    features[key].permissions.push({
      code: action,
      label: action,
      isGlobal: true,
      businesses: [],
      dependsOn: [],
      platforms: PLATFORMS,
    });
  }
  const snapshot: VersionSnapshot = {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    features,
    apps: [
      {
        code: 'commerce',
        name: 'Commerce',
        icon: 'box',
        features: Object.values(features).map(({ code, scope }) => ({ code, scope })),
      },
    ],
    businesses: {
      [BUSINESS]: {
        name: 'Test business',
        roleTemplates: {},
        plans: {
          [PLAN]: {
            code: PLAN,
            name: 'Test plan',
            isCustom: false,
            maxSites: null,
            unlockedPermissions: unlocks(codes),
          },
        },
      },
    },
  };
  return { snapshot, hash: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex') };
}
