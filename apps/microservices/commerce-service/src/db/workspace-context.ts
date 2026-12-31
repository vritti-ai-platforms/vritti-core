import type { DatabaseModuleOptions } from '@vritti/api-sdk/database';
import { type NatsHeaders, workspaceRoleOf } from '@vritti/platform/tenancy';

// Sets a request's workspace on the connection for its transaction, in one statement: what every access policy reads
export const applyWorkspaceContext: NonNullable<DatabaseModuleOptions['applyRlsContext']> = async (client, context) => {
  const r = context as NatsHeaders;
  // Only set the GUCs the workspace context carries — unset GUCs read as NULL in policies instead of failing uuid casts.
  // JIT is off: the RLS subqueries inflate cost estimates past jit_above_cost, so short queries spent seconds
  // compiling; a query that gains from it turns it back on with SET LOCAL jit = on in its transaction
  const parts = ["set_config('app.org_id', $1, true)", "set_config('jit', 'off', true)"];
  const values: string[] = [r.orgId];
  // The request runs as the role of its workspace, so each read policy adds the plain test that workspace
  // applies, which an index can serve
  parts.push(`set_config('role', $${values.length + 1}, true)`);
  values.push(workspaceRoleOf(r));
  if (r.siteId) {
    parts.push(`set_config('app.site_id', $${values.length + 1}, true)`);
    values.push(r.siteId);
    parts.push(`set_config('app.site_timezone', $${values.length + 1}, true)`);
    values.push(r.siteTimezone);
  }
  if (r.legalEntityId) {
    parts.push(`set_config('app.le_id', $${values.length + 1}, true)`);
    values.push(r.legalEntityId);
  }
  // A sales-org workspace: its legal entity comes in le_id, and the sales org's branch of every policy decides
  if (r.salesOrgId) {
    parts.push(`set_config('app.sales_org_id', $${values.length + 1}, true)`);
    values.push(r.salesOrgId);
  }
  if (r.purchasingOrgId) {
    parts.push(`set_config('app.purchasing_org_id', $${values.length + 1}, true)`);
    values.push(r.purchasingOrgId);
  }
  // The purchasing orgs a site or legal entity workspace reads (a site's, or those serving an LE's sites)
  if (r.purchasingOrgIds) {
    parts.push(`set_config('app.purchasing_org_ids', $${values.length + 1}, true)`);
    values.push(r.purchasingOrgIds);
  }
  // The sales orgs a site workspace delivers for, whose catalogs and prices it reads
  if (r.salesOrgIds) {
    parts.push(`set_config('app.sales_org_ids', $${values.length + 1}, true)`);
    values.push(r.salesOrgIds);
  }
  // The purchasing groups the caller is limited to in a purchasing org — absent means every group
  if (r.purchasingGroupIds) {
    parts.push(`set_config('app.purchasing_group_ids', $${values.length + 1}, true)`);
    values.push(r.purchasingGroupIds);
  }
  // The group's or purchasing org's member sites — absent means the workspace reads org-owned rows only
  if (r.siteIds) {
    parts.push(`set_config('app.site_ids', $${values.length + 1}, true)`);
    values.push(r.siteIds);
  }
  await client.query(`SELECT ${parts.join(', ')}`, values);
};
