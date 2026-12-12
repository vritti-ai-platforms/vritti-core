import { sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, type PgTable, pgPolicy } from '@vritti/api-sdk/drizzle-pg-core';
import { anyOf, namedSiteSql, orFalse, qualifiedName } from './building-blocks';
import {
  legalEntityReadCondition,
  type PurchasingOrgRowOptions,
  purchasingOrgReadCondition,
  siteDocumentReadCondition,
  siteDocumentWithLegalEntityRowsReadCondition,
  treeReadCondition,
  upwardReadCondition,
} from './read-conditions';
import { combineConditions, workspaceReadPolicies } from './workspace-condition';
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

  return [
    orgIsolationPolicy(),
    ...(namedSite
      ? workspaceReadPolicies(
          'reach_read',
          `${orFalse(read.sql)} or ${namedSite}`,
          combineConditions((siteRead) => anyOf(siteRead, namedSite), read),
        )
      : workspaceReadPolicies('reach_read', orFalse(read.sql), read)),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: write }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: update, withCheck: update }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: write }),
  ];
};
