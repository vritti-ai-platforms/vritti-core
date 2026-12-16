import { getTableConfig, type PgTable } from '@vritti/api-sdk/drizzle-pg-core';
import {
  CALLER_PURCHASING_GROUP_IDS,
  LE_GUC,
  LE_SITE_IDS,
  PURCHASING_ORG_GUC,
  SITE_GUC,
  WORKSPACE_SITE_IDS,
} from './settings';

// Names a table's owner columns, qualified by an alias when the condition runs inside a subquery
export const columnNames = (table?: string) => ({
  le: table ? `${table}.legal_entity_id` : 'legal_entity_id',
  site: table ? `${table}.site_id` : 'site_id',
  purchasingOrg: table ? `${table}.purchasing_organization_id` : 'purchasing_organization_id',
  purchasingGroup: table ? `${table}.purchasing_group_id` : 'purchasing_group_id',
});

// Passes when any of the conditions does
export const anyOf = (...conditions: string[]) => conditions.map((condition) => `(${condition})`).join(' or ');

// Turns a NULL answer into false, for a condition read as a value rather than a policy
export const orFalse = (condition: string) => `coalesce(${condition}, false)`;

// Renders a drizzle table as the schema-qualified text a policy body needs
export const qualifiedName = (table: PgTable) => {
  const { schema, name } = getTableConfig(table);
  return schema ? `${schema}.${name}` : name;
};

// Matches the rows of a site's legal entity a site sees: the LE's own, or with a share link any LE row it points at
export const legalEntityRowsForSiteSql = (table?: string, sharedWithSite?: string) => {
  const { le, site } = columnNames(table);
  return sharedWithSite ? `(${le} = ${LE_GUC} and ${sharedWithSite})` : `(${site} is null and ${le} = ${LE_GUC})`;
};

// Matches the rows whose given column names the request's site
export const namedSiteSql = (column: string) => `(${SITE_GUC} is not null and ${column} = ${SITE_GUC})`;

// Matches the rows whose given column names the request's legal entity; a site's LE too, so only an LE branch may use it
export const namedLegalEntitySql = (column: string) => `(${LE_GUC} is not null and ${column} = ${LE_GUC})`;

// Matches the rows whose given column names one of the request's purchasing org's sites
export const purchasingOrgNamedSiteSql = (column: string) =>
  `(${PURCHASING_ORG_GUC} is not null and ${column} = any(${WORKSPACE_SITE_IDS}))`;

// Limits a condition to the rows standing for a whole legal entity (no site)
export const legalEntityRowSql = (condition: string, table?: string) =>
  `${columnNames(table).site} is null and (${condition})`;

// Matches a row of one of the LE's sites, narrowed to the user's assigned sites once app.le_site_ids is sent
export const legalEntitySiteRowSql = (table?: string) => {
  const { le, site } = columnNames(table);
  return `${le} = ${LE_GUC} and ${site} is not null
      and (${LE_SITE_IDS} is null or ${site} = any(${LE_SITE_IDS}))`;
};

// Passes when the caller is limited to no purchasing groups, or the row's group is one of theirs
export const purchasingGroupAllowedSql = (table?: string) => {
  const { purchasingGroup } = columnNames(table);
  return `(${CALLER_PURCHASING_GROUP_IDS} is null or ${purchasingGroup} = any(${CALLER_PURCHASING_GROUP_IDS}))`;
};
