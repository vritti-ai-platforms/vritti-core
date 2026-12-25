import { sql } from '@vritti/api-sdk/drizzle-orm';

export const ORG_GUC = "cast(nullif(current_setting('app.org_id', true), '') as uuid)";
export const LE_GUC = "cast(nullif(current_setting('app.le_id', true), '') as uuid)";
export const SITE_GUC = "cast(nullif(current_setting('app.site_id', true), '') as uuid)";
export const SALES_ORG_GUC = "cast(nullif(current_setting('app.sales_org_id', true), '') as uuid)";
export const PURCHASING_ORG_GUC = "cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)";

export const WORKSPACE_SITE_IDS = "string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]";
export const LE_SITE_IDS = "string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]";
export const SERVING_PURCHASING_ORG_IDS =
  "string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]";
// The sales organizations a site workspace delivers for
export const SERVING_SALES_ORG_IDS =
  "string_to_array(nullif(current_setting('app.sales_org_ids', true), ''), ',')::uuid[]";
export const CALLER_PURCHASING_GROUP_IDS =
  "string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]";

// Reads the request's site as a SQL value, for a filter or insert the caller named no site for
export const currentSiteId = () => sql.raw(SITE_GUC);

// Reads the request's legal entity as a SQL value — a site's LE in a site workspace
export const currentLegalEntityId = () => sql.raw(LE_GUC);

// Reads the request's sales organization as a SQL value, NULL outside a sales-org workspace
export const currentSalesOrgId = () => sql.raw(SALES_ORG_GUC);

// Reads the request's purchasing organization as a SQL value, NULL outside a purchasing-org workspace
export const currentPurchasingOrgId = () => sql.raw(PURCHASING_ORG_GUC);

// Reads the purchasing organizations serving a site or LE workspace, as a uuid[] (a site's standard one first)
export const readPurchasingOrgIds = () => sql.raw(SERVING_PURCHASING_ORG_IDS);
