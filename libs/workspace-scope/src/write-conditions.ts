import { sql } from '@vritti/api-sdk/drizzle-orm';
import type { AnyPgColumn, PgTable } from '@vritti/api-sdk/drizzle-pg-core';
import {
  anyOf,
  columnNames,
  legalEntityRowSql,
  legalEntitySiteRowSql,
  orFalse,
  purchasingGroupAllowedSql,
  qualifiedName,
} from './building-blocks';
import type { PurchasingOrgRowOptions } from './read-conditions';
import {
  CALLER_PURCHASING_GROUP_IDS,
  LE_GUC,
  ORG_GUC,
  PURCHASING_ORG_GUC,
  SERVING_PURCHASING_ORG_IDS,
  SITE_GUC,
  WORKSPACE_SITE_IDS,
} from './settings';
import { byWorkspace, forLegalEntity, forOrg, forPurchasingOrg, forSite } from './workspace-condition';

// Matches rows whose owner columns are exactly the request's workspace
export const ownedByThisWorkspaceSql = (table?: string) => {
  const { le, site } = columnNames(table);
  return byWorkspace([
    forSite(`${site} = ${SITE_GUC} and ${le} = ${LE_GUC}`),
    forPurchasingOrg('false'),
    forLegalEntity(`${le} = ${LE_GUC} and ${site} is null`),
    forOrg(`${le} is null and ${site} is null`),
  ]).sql;
};

// Matches the site documents a workspace writes: a site its own, an LE its sites'
export const siteDocumentWriteSql = (table?: string) => {
  const { le, site } = columnNames(table);
  return byWorkspace([
    forSite(`${site} = ${SITE_GUC} and ${le} = ${LE_GUC}`),
    forPurchasingOrg('false'),
    forLegalEntity(legalEntitySiteRowSql(table)),
  ]).sql;
};

// Matches the site documents only the LE writes: its sites', which the sites themselves only read
export const legalEntityWritesSiteRowsSql = (table?: string) =>
  byWorkspace([forSite('false'), forPurchasingOrg('false'), forLegalEntity(legalEntitySiteRowSql(table))]).sql;

// Matches rows a workspace owns, and for an LE also the rows of its sites
export const legalEntityWritesSitesSql = (table?: string) =>
  anyOf(ownedByThisWorkspaceSql(table), siteDocumentWriteSql(table));

// Matches LE-owned rows the LE itself writes
export const legalEntityWriteSql = (table?: string) => {
  const { le } = columnNames(table);
  return byWorkspace([forSite('false'), forPurchasingOrg('false'), forLegalEntity(`${le} = ${LE_GUC}`)]).sql;
};

// Matches site documents and the whole-LE rows among them, each written by its owner
export const siteDocumentWithLegalEntityRowsWriteSql = (table?: string) =>
  anyOf(siteDocumentWriteSql(table), legalEntityRowSql(legalEntityWriteSql(table), table));

// Matches purchasing-org rows the purchasing org writes — a site override only for its sites, in the caller's groups
export const purchasingOrgWriteSql =
  (options: PurchasingOrgRowOptions = {}) =>
  (table?: string) => {
    const { site, purchasingOrg } = columnNames(table);
    const forItsSites = options.siteRows ? ` and (${site} is null or ${site} = any(${WORKSPACE_SITE_IDS}))` : '';
    const forCallerGroups = options.purchasingGroups ? ` and ${purchasingGroupAllowedSql(table)}` : '';
    return `${PURCHASING_ORG_GUC} is not null and ${purchasingOrg} = ${PURCHASING_ORG_GUC}${forItsSites}${forCallerGroups}`;
  };

// Matches a site's own override rows of a purchasing org that serves it, which the site writes itself
export const siteWritesOwnPurchasingOrgRowsSql = (table?: string) => {
  const { site, purchasingOrg } = columnNames(table);
  return `${PURCHASING_ORG_GUC} is null and ${SITE_GUC} is not null and ${site} = ${SITE_GUC}
      and ${purchasingOrg} = any(${SERVING_PURCHASING_ORG_IDS})`;
};

// Matches purchasing-org rows the purchasing org writes, or a site writes as its own row of a purchasing org serving it
export const purchasingOrgWithSiteWritesSql = (table?: string) =>
  anyOf(purchasingOrgWriteSql()(table), siteWritesOwnPurchasingOrgRowsSql(table));

// Matches the rows anyone updating a purchasing org's row may write under it: the purchasing org, a site its own rows,
// and the sites and LEs the purchasing org serves (a receipt completing a purchase)
export const purchasingOrgWithServedWritesSql = (table?: string) =>
  anyOf(purchasingOrgWithSiteWritesSql(table), servedByPurchasingOrgSql(table));

// Matches the site documents a purchasing org raised for one of its sites, in the caller's groups when grouped
export const purchasingOrgSiteDocumentWriteSql =
  (options: { purchasingGroups?: boolean } = {}) =>
  (table?: string) => {
    const { site, purchasingOrg } = columnNames(table);
    const forCallerGroups = options.purchasingGroups ? ` and ${purchasingGroupAllowedSql(table)}` : '';
    return `${PURCHASING_ORG_GUC} is not null and ${site} = any(${WORKSPACE_SITE_IDS})
      and ${purchasingOrg} = ${PURCHASING_ORG_GUC}${forCallerGroups}`;
  };

// Matches the site documents written by their site, their LE, or the purchasing org that raised them
export const siteDocumentWithPurchasingOrgWriteSql =
  (options: { purchasingGroups?: boolean } = {}) =>
  (table?: string) =>
    anyOf(siteDocumentWriteSql(table), purchasingOrgSiteDocumentWriteSql(options)(table));

// Matches rows of a purchasing org's sites that carry no purchasing org of their own (an item's group at a site)
export const purchasingOrgSiteRowsUpdateSql = (table?: string) => {
  const { site } = columnNames(table);
  return `${PURCHASING_ORG_GUC} is not null and ${site} = any(${WORKSPACE_SITE_IDS})`;
};

// Passes outside a purchasing org, and inside one for rows in the caller's groups
export const purchasingOrgSiteDocumentGroupSql = (table?: string) =>
  `${PURCHASING_ORG_GUC} is null or ${purchasingGroupAllowedSql(table)}`;

// Matches rows of a purchasing org that serves the request's site or LE
export const servedByPurchasingOrgSql = (table?: string) => {
  const { purchasingOrg } = columnNames(table);
  return `${PURCHASING_ORG_GUC} is null and ${purchasingOrg} = any(${SERVING_PURCHASING_ORG_IDS})`;
};

// Passes in the organization workspace itself, with no narrower workspace set
const orgWorkspaceSql = () =>
  `${ORG_GUC} is not null and ${LE_GUC} is null and ${SITE_GUC} is null and ${PURCHASING_ORG_GUC} is null`;

// Matches rows the organization writes for a purchasing org it names
export const orgWritesForPurchasingOrgSql = (table?: string) =>
  `${orgWorkspaceSql()} and ${columnNames(table).purchasingOrg} is not null`;

// Matches rows the organization writes for a legal entity it names
export const orgWritesForLegalEntitySql = (table?: string) =>
  `${orgWorkspaceSql()} and ${columnNames(table).le} is not null`;

// Picks the write condition of a site document from siteDocumentPolicies' options
export const siteDocumentWriteSqlFor = (options?: {
  legalEntityRows?: boolean;
  legalEntityWritesOnly?: boolean;
  purchasingOrgWrites?: boolean;
  purchasingOrgWritesOnly?: boolean;
  purchasingGroups?: boolean;
}) => {
  if (options?.legalEntityWritesOnly) return legalEntityWritesSiteRowsSql;
  if (options?.purchasingOrgWritesOnly) return purchasingOrgSiteDocumentWriteSql();
  if (options?.purchasingOrgWrites) {
    return siteDocumentWithPurchasingOrgWriteSql({ purchasingGroups: options.purchasingGroups });
  }
  return options?.legalEntityRows ? siteDocumentWithLegalEntityRowsWriteSql : siteDocumentWriteSql;
};

// Turns a write condition into a boolean column, its owner columns qualified by the table
const selectableCondition = (table: PgTable, condition: (table?: string) => string) =>
  sql<boolean>`${sql.raw(orFalse(condition(qualifiedName(table))))}`;

// Shows whether workspaceScopePolicies / workspaceHierarchyPolicies let the workspace write the row
export const ownedByWorkspaceExpression = (table: PgTable) => selectableCondition(table, ownedByThisWorkspaceSql);

// Shows whether workspaceHierarchyPolicies({ legalEntityWritesSites }) lets the workspace write the row
export const writableWithLegalEntitySitesExpression = (table: PgTable) =>
  selectableCondition(table, legalEntityWritesSitesSql);

// Shows whether siteDocumentPolicies({ legalEntityRows: true }) lets the workspace write the row
export const siteDocumentWithLegalEntityRowsWritableExpression = (table: PgTable) =>
  selectableCondition(table, siteDocumentWithLegalEntityRowsWriteSql);

// Shows whether purchasingOrgOwnedPolicies(options) lets the workspace write the row
export const purchasingOrgWritableExpression = (table: PgTable, options: PurchasingOrgRowOptions = {}) =>
  selectableCondition(table, purchasingOrgWriteSql(options));

// Shows whether the caller may act on a row of the purchasing group, as the purchasing-group write policies decide
export const callerWritesGroupSql = (purchasingGroupId: AnyPgColumn) =>
  sql<boolean>`coalesce(${sql.raw(PURCHASING_ORG_GUC)} is null or ${sql.raw(CALLER_PURCHASING_GROUP_IDS)} is null or ${purchasingGroupId} = any(${sql.raw(CALLER_PURCHASING_GROUP_IDS)}), false)`;
