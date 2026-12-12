import { conditionValue, type FilterCondition, isUuid } from '@vritti/api-sdk/conditions';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';

export type PurchasingOrgWorkspace = { purchasingOrgId: string; siteIds: string[] };

// The request's purchasing organization and the sites of it
export function purchasingOrgWorkspaceOf(headers: NatsHeaders): PurchasingOrgWorkspace {
  return { purchasingOrgId: headers.purchasingOrgId, siteIds: headers.siteIds.split(',').filter(Boolean) };
}

// The purchasing organizations serving a site or LE workspace
export function servingPurchasingOrgIdsOf(headers: NatsHeaders): string[] {
  return headers.purchasingOrgIds.split(',').filter(Boolean);
}

// The table context field naming the purchasing org a table reads prices and terms in
export const PURCHASING_ORG_CONTEXT_FIELD = 'purchasingOrganization';

// The purchasing org a table or chart context names, if any
export function contextPurchasingOrgId(context: FilterCondition[]): string | null {
  const value = conditionValue(context, PURCHASING_ORG_CONTEXT_FIELD);
  return value && isUuid(value) ? value : null;
}

// The purchasing organization a site table's context names, when it serves the site; none otherwise, so the table shows
// nothing
export function servingContextPurchasingOrgId(headers: NatsHeaders, purchasingOrgId: string | null): string | null {
  return purchasingOrgId && servingPurchasingOrgIdsOf(headers).includes(purchasingOrgId) ? purchasingOrgId : null;
}

// Rejects a purchasing organization that does not serve the request's site or LE
export function assertServingPurchasingOrg(
  headers: NatsHeaders,
  purchasingOrgId: string,
  field = 'purchasingOrganizationId',
): void {
  if (servingPurchasingOrgIdsOf(headers).includes(purchasingOrgId)) return;
  throw new BadRequestException({
    label: 'Purchasing Organization Not Serving Site',
    detail: 'Pick a purchasing organization this site is added to.',
    errors: [{ field, message: 'Not a purchasing organization of this site' }],
  });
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
