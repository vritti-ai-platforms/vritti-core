import { sql } from '@vritti/api-sdk/drizzle-orm';

export const ORG_GUC = "cast(nullif(current_setting('app.org_id', true), '') as uuid)";
export const LE_GUC = "cast(nullif(current_setting('app.le_id', true), '') as uuid)";
export const SITE_GUC = "cast(nullif(current_setting('app.site_id', true), '') as uuid)";
export const SITE_GROUP_GUC = "cast(nullif(current_setting('app.site_group_id', true), '') as uuid)";
export const PURCHASING_ORG_GUC = "cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid)";

export const WORKSPACE_SITE_IDS = "string_to_array(nullif(current_setting('app.site_ids', true), ''), ',')::uuid[]";
export const LE_SITE_IDS = "string_to_array(nullif(current_setting('app.le_site_ids', true), ''), ',')::uuid[]";
export const SERVING_PURCHASING_ORG_IDS =
  "string_to_array(nullif(current_setting('app.purchasing_org_ids', true), ''), ',')::uuid[]";
export const CALLER_PURCHASING_GROUP_IDS =
  "string_to_array(nullif(current_setting('app.purchasing_group_ids', true), ''), ',')::uuid[]";

export const SITE_SET_WORKSPACE = `(${SITE_GROUP_GUC} is not null or ${PURCHASING_ORG_GUC} is not null)`;

// Reads the request's site as a SQL value, for a filter or insert the caller named no site for
export const currentSiteId = () => sql.raw(SITE_GUC);

// Reads the request's legal entity as a SQL value — a site's LE in a site workspace
export const currentLegalEntityId = () => sql.raw(LE_GUC);

// Reads the request's purchasing organization as a SQL value, NULL outside a purchasing-org workspace
export const currentPurchasingOrgId = () => sql.raw(PURCHASING_ORG_GUC);

// Reads the purchasing organizations serving a site or LE workspace, as a uuid[] (a site's standard one first)
export const readPurchasingOrgIds = () => sql.raw(SERVING_PURCHASING_ORG_IDS);

// The purchasing organization a workspace buys for: a purchasing org's own, else the first a site or LE reads (a site's
// standard one)
export const buyingPurchasingOrgId = () => sql`coalesce(${currentPurchasingOrgId()}, (${readPurchasingOrgIds()})[1])`;
