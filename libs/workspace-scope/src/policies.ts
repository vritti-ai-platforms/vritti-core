import { sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, type PgTable, pgPolicy } from '@vritti/api-sdk/drizzle-pg-core';
import { type WorkspaceRole, WorkspaceRoleValues } from '@vritti/platform/tenancy';
import {
  anyOf,
  namedLegalEntitySql,
  namedSiteSql,
  orFalse,
  purchasingOrgNamedSiteSql,
  qualifiedName,
} from './building-blocks';
import {
  legalEntityReadCondition,
  type PurchasingOrgRowOptions,
  purchasingOrgReadCondition,
  siteDocumentReadCondition,
  siteDocumentWithLegalEntityRowsReadCondition,
  treeReadCondition,
  upwardReadCondition,
} from './read-conditions';
import { SALES_ORG_GUC, SERVING_SALES_ORG_IDS } from './settings';
import {
  byWorkspace,
  combineConditions,
  forOrg,
  forPurchasingOrg,
  forSalesOrg,
  forSite,
  type WorkspaceCondition,
  workspaceReadPolicies,
} from './workspace-condition';
import {
  legalEntityWriteSql,
  legalEntityWritesSitesSql,
  orgWritesForLegalEntitySql,
  orgWritesForPurchasingOrgSql,
  ownedByThisWorkspaceSql,
  purchasingOrgSiteRowsUpdateSql,
  purchasingOrgWriteSql,
  servedByPurchasingOrgSql,
  siteDocumentWithLegalEntityRowsWriteSql,
  siteDocumentWriteSqlFor,
  siteWritesOwnPurchasingOrgRowsSql,
} from './write-conditions';

// Lets a connection see only its organization's rows — the one permissive policy every other policy narrows
export const orgIsolationPolicy = () =>
  pgPolicy('org_isolation', {
    for: 'all',
    using: sql`organization_id = (select current_setting('app.org_id', true)::uuid)`,
  });

// Guards a table owning its workspace columns, read upward only: a workspace sees its own rows and those above it
export const workspaceScopePolicies = (name: string) => {
  const read = upwardReadCondition();
  const owned = sql.raw(orFalse(ownedByThisWorkspaceSql()));

  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies(name, orFalse(read.sql), read),
    // A new row must land in exactly this workspace
    pgPolicy(`${name}_insert`, { as: 'restrictive', for: 'insert', withCheck: owned }),
    // An owned row may change, but not move out of this workspace
    pgPolicy(`${name}_update`, { as: 'restrictive', for: 'update', using: owned, withCheck: owned }),
    // Only an owned row may go; a delete has no new row for WITH CHECK, so ownership sits in USING
    pgPolicy(`${name}_delete`, { as: 'restrictive', for: 'delete', using: owned }),
  ];
};

type SharedLink<TLink extends PgTable> = { table: TLink; fk: (table: TLink) => AnyPgColumn; id: AnyPgColumn };

// Guards a table owning its workspace columns, read both ways: a workspace also sees the rows of those below it
export const workspaceHierarchyPolicies = <TLinks extends PgTable[]>(options?: {
  sharedThrough?: { [K in keyof TLinks]: SharedLink<TLinks[K]> };
  legalEntityWritesSites?: boolean;
}) => {
  const owned = sql.raw(
    options?.legalEntityWritesSites ? orFalse(legalEntityWritesSitesSql()) : ownedByThisWorkspaceSql(),
  );
  // A site sees an LE row another link table points at for it (a quotation posted to the site)
  const sharedWithSite = options?.sharedThrough
    ? `(${options.sharedThrough
        .map((link) => `${link.id.name} in (select l.${link.fk(link.table).name} from ${qualifiedName(link.table)} l)`)
        .join(' or ')})`
    : undefined;
  const read = treeReadCondition(undefined, sharedWithSite);

  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies('reach_read', read.sql, read),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: owned }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: owned }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: owned }),
  ];
};

// Guards a table a legal entity owns (no site_id): the LE writes, every other workspace reads
export const legalEntityOwnedPolicies = (options: { orgWrites?: boolean } = {}) => {
  const read = legalEntityReadCondition();
  const write = sql.raw(orFalse(legalEntityWriteSql()));
  const insertOrUpdate = options.orgWrites
    ? sql.raw(orFalse(anyOf(legalEntityWriteSql(), orgWritesForLegalEntitySql())))
    : write;

  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies('reach_read', orFalse(read.sql), read),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: insertOrUpdate }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: insertOrUpdate, withCheck: insertOrUpdate }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: write }),
  ];
};

// Guards a table a purchasing organization owns: the purchasing org writes, every other workspace reads. With
// orgWritesOnly the organization writes its purchasing orgs' rows and each purchasing org only reads its own — the
// rules the organization sets for it. With siteWrites (on siteRows) a site also writes its own override rows of the
// purchasing orgs serving it
export const purchasingOrgOwnedPolicies = (
  options: PurchasingOrgRowOptions & {
    servedUpdates?: boolean;
    orgWrites?: boolean;
    orgWritesOnly?: boolean;
    siteWrites?: boolean;
  } = {},
) => {
  const read = purchasingOrgReadCondition(options)();
  if (options.orgWritesOnly) {
    const orgWrite = sql.raw(orFalse(orgWritesForPurchasingOrgSql()));
    return [
      orgIsolationPolicy(),
      ...workspaceReadPolicies('reach_read', orFalse(read.sql), read),
      pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: orgWrite }),
      pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: orgWrite, withCheck: orgWrite }),
      pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: orgWrite }),
    ];
  }
  const ownWrite = options.siteWrites
    ? anyOf(purchasingOrgWriteSql(options)(), siteWritesOwnPurchasingOrgRowsSql())
    : purchasingOrgWriteSql(options)();
  const write = sql.raw(orFalse(ownWrite));
  const orgWrite = options.orgWrites ? [orgWritesForPurchasingOrgSql()] : [];
  const insert = options.orgWrites ? sql.raw(orFalse(anyOf(ownWrite, ...orgWrite))) : write;
  const update =
    options.servedUpdates || options.orgWrites
      ? sql.raw(orFalse(anyOf(ownWrite, ...(options.servedUpdates ? [servedByPurchasingOrgSql()] : []), ...orgWrite)))
      : write;

  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies('reach_read', orFalse(read.sql), read),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: insert }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: update, withCheck: update }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: write }),
  ];
};

// Guards a table a sales organization owns: the sales org reads and writes its own rows, the organization reads them
// all. `servedReads` lets a site read the rows of the sales orgs it delivers for (their catalogs and prices), never
// write them; `supplyReads` lets a purchasing org read the rows of the sales orgs our sites supply each other through
// (the prices it buys at), never write them; `orgWrites` lets the organization write any of them (a checkout it converts
// takes lines out of a cart). No other workspace sees them
export const salesOrgOwnedPolicies = (
  options: { servedReads?: boolean; supplyReads?: boolean; orgWrites?: boolean } = {},
) => {
  const own = `sales_organization_id = ${SALES_ORG_GUC}`;
  const read = byWorkspace([
    forSalesOrg(own),
    ...(options.servedReads ? [forSite(`sales_organization_id = any(${SERVING_SALES_ORG_IDS})`)] : []),
    ...(options.supplyReads ? [forPurchasingOrg(`sales_organization_id = any(${SERVING_SALES_ORG_IDS})`)] : []),
    forOrg('true'),
  ]);
  const write = sql.raw(orFalse(byWorkspace([forSalesOrg(own), ...(options.orgWrites ? [forOrg('true')] : [])]).sql));
  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies('reach_read', orFalse(read.sql), read),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: write }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: write, withCheck: write }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: write }),
  ];
};

// Guards a legal-entity document a site may also own: the LE writes all of it, a site its own rows
export const legalEntityDocumentPolicies = () => {
  const read = siteDocumentReadCondition();
  const write = sql.raw(orFalse(siteDocumentWithLegalEntityRowsWriteSql()));

  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies('reach_read', orFalse(read.sql), read),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: write }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: write, withCheck: write }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: write }),
  ];
};

// Guards a site document (both owner columns set): a site writes its own rows, an LE its sites', others read
export const siteDocumentPolicies = (options?: {
  legalEntityRows?: boolean;
  readByOwnerSite?: AnyPgColumn;
  readByOwnerLegalEntity?: AnyPgColumn;
  purchasingOrgReadsBy?: AnyPgColumn;
  legalEntityWritesOnly?: boolean;
  purchasingOrgWrites?: boolean;
  purchasingOrgWritesOnly?: boolean;
  purchasingOrgUpdates?: boolean;
  purchasingGroups?: boolean;
}) => {
  const read = options?.legalEntityRows ? siteDocumentWithLegalEntityRowsReadCondition() : siteDocumentReadCondition();
  const write = sql.raw(orFalse(siteDocumentWriteSqlFor(options)()));
  const update = options?.purchasingOrgUpdates
    ? sql.raw(orFalse(anyOf(siteDocumentWriteSqlFor(options)(), purchasingOrgSiteRowsUpdateSql())))
    : write;
  // With readByOwnerSite, a site also reads the rows whose column names it, whatever their owner columns say
  const namedSite = options?.readByOwnerSite ? namedSiteSql(options.readByOwnerSite.name) : undefined;
  // With readByOwnerLegalEntity, an LE also reads the rows whose column names it; its sites' reach stays their own
  const legalEntityNamed = options?.readByOwnerLegalEntity
    ? namedLegalEntitySql(options.readByOwnerLegalEntity.name)
    : undefined;
  // With purchasingOrgReadsBy, a purchasing org also reads the rows whose column names one of its sites
  const purchasingOrgNamed = options?.purchasingOrgReadsBy
    ? purchasingOrgNamedSiteSql(options.purchasingOrgReadsBy.name)
    : undefined;
  const siteRead = namedSite ? combineConditions((own) => anyOf(own, namedSite), read) : read;
  const legalEntityRead = legalEntityNamed
    ? withRoleRead(siteRead, WorkspaceRoleValues.LEGAL_ENTITY, legalEntityNamed)
    : siteRead;
  const ownerRead = purchasingOrgNamed
    ? withRoleRead(legalEntityRead, WorkspaceRoleValues.PURCHASING_ORG, purchasingOrgNamed)
    : legalEntityRead;
  const ownerWhole = [orFalse(read.sql), namedSite, legalEntityNamed, purchasingOrgNamed]
    .filter((condition) => condition !== undefined)
    .join(' or ');

  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies('reach_read', ownerWhole, ownerRead),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: write }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: update, withCheck: update }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: write }),
  ];
};

// Widens only one role's branch of a read condition by another condition, every other role's unchanged
const withRoleRead = (condition: WorkspaceCondition, role: WorkspaceRole, also: string): WorkspaceCondition => ({
  sql: condition.sql,
  byRole: { ...condition.byRole, [role]: anyOf(condition.byRole[role], also) },
});
