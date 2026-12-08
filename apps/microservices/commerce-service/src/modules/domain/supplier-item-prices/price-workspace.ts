import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';

export type PurchasingOrgWorkspace = { purchasingOrgId: string; siteIds: string[] };

// The request's purchasing organization and the sites of it
export function purchasingOrgWorkspaceOf(headers: NatsHeaders): PurchasingOrgWorkspace {
  return { purchasingOrgId: headers.purchasingOrgId, siteIds: headers.siteIds.split(',').filter(Boolean) };
}

// The purchasing organization a site workspace reads prices in: its standard one, which core sends first
export function standardPurchasingOrgIdOf(headers: NatsHeaders): string | undefined {
  return headers.purchasingOrgIds.split(',').find(Boolean);
}

// Rejects a site that is not one of the purchasing organization's; an empty site stands for the purchasing organization
export function assertSitesOfPurchasingOrg(
  workspace: PurchasingOrgWorkspace,
  siteIds: (string | null)[],
  field = 'siteIds',
): void {
  const ownSites = new Set(workspace.siteIds);
  if (siteIds.every((siteId) => siteId === null || ownSites.has(siteId))) return;
  throw new BadRequestException({
    label: 'Site Not In Purchasing Organization',
    detail: 'Prices and quotations can only be set for sites of this purchasing organization.',
    errors: [{ field, message: 'Not a site of this purchasing organization' }],
  });
}
