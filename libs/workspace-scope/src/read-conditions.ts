import { anyOf, columnNames, legalEntityRowSql, legalEntityRowsForSiteSql } from './building-blocks';
import { LE_GUC, PURCHASING_ORG_GUC, SERVING_PURCHASING_ORG_IDS, SITE_GUC, WORKSPACE_SITE_IDS } from './settings';
import {
  byWorkspace,
  combineConditions,
  forLegalEntity,
  forOrg,
  forPurchasingOrg,
  forSite,
  forSiteGroup,
  forSiteSets,
} from './workspace-condition';

export type PurchasingOrgRowOptions = { siteRows?: boolean; purchasingGroups?: boolean };

// Sees its own rows and those of every workspace above it (org → LE → site)
export const upwardReadCondition = (table?: string) => {
  const { le, site } = columnNames(table);
  const orgRow = `(${le} is null and ${site} is null)`;
  const ownLegalEntityRow = `(${le} = ${LE_GUC} and ${site} is null)`;
  return byWorkspace([
    forSite(`${orgRow}
      or ${ownLegalEntityRow}
      or (${le} = ${LE_GUC} and ${site} = ${SITE_GUC})`),
    forSiteSets(`${orgRow}
      or (${site} = any(${WORKSPACE_SITE_IDS}))`),
    forLegalEntity(`${orgRow}
      or ${ownLegalEntityRow}`),
    forOrg(`${le} is null and ${site} is null`),
  ]);
};

// Sees what upwardReadCondition sees plus the rows of every workspace below it; sibling sites stay apart
export const treeReadCondition = (table?: string, sharedWithSite?: string) => {
  const { le, site } = columnNames(table);
  const orgRow = `(${le} is null and ${site} is null)`;
  return byWorkspace([
    forSite(
      `${orgRow}
      or ${legalEntityRowsForSiteSql(table, sharedWithSite)}
      or (${site} = ${SITE_GUC})`,
      "a site: org-owned rows, its own LE's rows, its own rows",
    ),
    forSiteSets(
      `${orgRow}
      or (${site} = any(${WORKSPACE_SITE_IDS}))`,
      'a site group or purchasing org: org-owned rows plus whatever its sites own, and nothing else',
    ),
    forLegalEntity(
      `${orgRow}
      or (${le} = ${LE_GUC})`,
      'an LE: org-owned rows, its own rows, and everything its sites own',
    ),
    forOrg('true', 'the org workspace: every row in the organization'),
  ]);
};

// Sees site documents: a site its own, a site group or purchasing org its sites', an LE its sites', the org all
export const siteDocumentReadCondition = (table?: string) => {
  const { le, site } = columnNames(table);
  return byWorkspace([
    forSite(`${site} = ${SITE_GUC}`),
    forSiteSets(`${site} = any(${WORKSPACE_SITE_IDS})`),
    forLegalEntity(`${le} = ${LE_GUC}`),
    forOrg('true'),
  ]);
};

// Sees LE-owned rows: an LE and its sites the LE's, a site group, purchasing org and the org every LE's
export const legalEntityReadCondition = (table?: string) => {
  const { le } = columnNames(table);
  return byWorkspace([
    forSite(`${le} = ${LE_GUC}`),
    forSiteSets('true'),
    forLegalEntity(`${le} = ${LE_GUC}`),
    forOrg('true'),
  ]);
};

// Sees site documents and the LE rows among them that stand for the whole legal entity
export const siteDocumentWithLegalEntityRowsReadCondition = (table?: string) =>
  combineConditions(
    (siteRead, legalEntityRead) => anyOf(siteRead, legalEntityRowSql(legalEntityRead, table)),
    siteDocumentReadCondition(table),
    legalEntityReadCondition(table),
  );

// Narrows a site to the rows of its own site, leaving every other workspace's reach as it is
export const ownSiteRowsCondition = (table?: string) => {
  const { site } = columnNames(table);
  return byWorkspace([forSite(`${site} = ${SITE_GUC}`), forSiteSets('true'), forLegalEntity('true'), forOrg('true')]);
};

// Sees purchasing-org rows: the purchasing org its own, a site or LE those of the purchasing orgs serving it, the rest all
export const purchasingOrgReadCondition =
  (options: PurchasingOrgRowOptions = {}) =>
  (table?: string) => {
    const { site, purchasingOrg } = columnNames(table);
    // A row may override the purchasing org's row for one site; a site sees only its own overrides
    const forOwnSiteOnly = options.siteRows ? ` and (${site} is null or ${site} = ${SITE_GUC})` : '';
    return byWorkspace([
      forSite(`${purchasingOrg} = any(${SERVING_PURCHASING_ORG_IDS})${forOwnSiteOnly}`),
      forPurchasingOrg(`${purchasingOrg} = ${PURCHASING_ORG_GUC}`),
      forSiteGroup('true'),
      forLegalEntity(`${purchasingOrg} = any(${SERVING_PURCHASING_ORG_IDS})`),
      forOrg('true'),
    ]);
  };
