import type { NatsHeaders } from '@vritti/platform/tenancy';

// Returns the workspace context of the organization alone, or of one of its sites with that site's legal entity
export function workspaceOf(orgId: string, site?: { siteId: string; legalEntityId: string }): NatsHeaders {
  return {
    orgId,
    userId: '',
    appId: '',
    siteId: site?.siteId ?? '',
    legalEntityId: site?.legalEntityId ?? '',
    salesOrgId: '',
    purchasingOrgId: '',
    purchasingOrgIds: '',
    salesOrgIds: '',
    purchasingGroupIds: '',
    siteIds: '',
    siteContexts: '',
    siteTimezone: '',
    leCurrencyCode: '',
    platform: '',
    sessionId: '',
  };
}
