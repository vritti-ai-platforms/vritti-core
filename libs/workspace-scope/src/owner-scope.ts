import { getColumnTable, getTableName, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, getTableConfig, type PgTable, pgPolicy } from '@vritti/api-sdk/drizzle-pg-core';
import type { ActivitySubjectConfig } from '@vritti/platform/activity/server';
import { anyOf, columnNames, orFalse, qualifiedName } from './building-blocks';
import { orgIsolationPolicy } from './policies';
import { ownSiteRowsCondition } from './read-conditions';
import { LE_GUC, PURCHASING_ORG_GUC, SERVING_PURCHASING_ORG_IDS, SITE_GUC, WORKSPACE_SITE_IDS } from './settings';
import {
  byWorkspace,
  forLegalEntity,
  forOrg,
  forPurchasingOrg,
  forSite,
  workspaceReadPolicies,
} from './workspace-condition';
import {
  legalEntityWriteSql,
  legalEntityWritesSitesSql,
  ownedByThisWorkspaceSql,
  purchasingOrgSiteDocumentGroupSql,
  purchasingOrgWithServedWritesSql,
  purchasingOrgWithSiteWritesSql,
  purchasingOrgWriteSql,
  siteDocumentWithLegalEntityRowsWriteSql,
  siteDocumentWithPurchasingOrgWriteSql,
  siteDocumentWriteSql,
} from './write-conditions';

// The write condition an owner table's children inherit, keyed by the policy set the owner uses
const OWNER_WRITE_CONDITIONS = {
  siteDocument: siteDocumentWriteSql,
  siteDocumentWithLegalEntityRows: siteDocumentWithLegalEntityRowsWriteSql,
  siteDocumentWithPurchasingOrg: siteDocumentWithPurchasingOrgWriteSql(),
  siteDocumentWithPurchasingOrgGrouped: siteDocumentWithPurchasingOrgWriteSql({ purchasingGroups: true }),
  legalEntityWritesSites: legalEntityWritesSitesSql,
  purchasingOrg: purchasingOrgWriteSql(),
  purchasingOrgWithSiteWrites: purchasingOrgWithSiteWritesSql,
  purchasingOrgWithServedWrites: purchasingOrgWithServedWritesSql,
} as const;

// Picks an owner table's write condition from its columns: the LE-only one without site_id, the full pair otherwise
const ownerWriteSqlFor = (table: PgTable, alias: string) => {
  const hasSite = getTableConfig(table).columns.some((column) => column.name === columnNames().site);
  return hasSite ? ownedByThisWorkspaceSql(alias) : legalEntityWriteSql(alias);
};

type ScopeHops<TTables extends readonly PgTable[]> = {
  [Index in keyof TTables]: { table: TTables[Index]; fk: (table: TTables[Index]) => AnyPgColumn };
};

// Resolves one link of the chain up to the owner into its table and the column pointing further up
const resolveHop = <TTable extends PgTable>(hop: { table: TTable; fk: (table: TTable) => AnyPgColumn }) => ({
  table: qualifiedName(hop.table),
  column: hop.fk(hop.table).name,
});

type SiteFlag = { flag: AnyPgColumn; item?: { column: AnyPgColumn; childColumn: AnyPgColumn } };

type SiteInsertLink<TLink extends PgTable> = {
  table: TLink;
  fk: (table: TLink) => AnyPgColumn;
  active: (table: TLink) => AnyPgColumn;
  unlessFlagged?: SiteFlag[];
};

// Names a child column in a policy body, qualified by its table since a subquery may have a column of the same name
const childColumnSql = (column: AnyPgColumn) => `${getTableName(getColumnTable(column))}.${column.name}`;

// Passes when no row of the flag's site table at this site has the flag on, for the child's item when it is per item
const notFlaggedAtThisSiteSql = ({ flag, item }: SiteFlag) => {
  const { site } = columnNames('f');
  const forItem = item ? ` and f.${item.column.name} = ${childColumnSql(item.childColumn)}` : '';
  return `not exists (select 1 from ${qualifiedName(getColumnTable(flag) as PgTable)} f
    where ${site} = ${SITE_GUC} and f.${flag.name}${forItem})`;
};

// Passes when an active link row at this site points at the child's owner, unless a site flag takes that away
const linkedAtThisSiteSql = <TLink extends PgTable>(childFk: AnyPgColumn, link: SiteInsertLink<TLink>) => {
  const { site } = columnNames('l');
  const linked = `${SITE_GUC} is not null and exists (select 1 from ${qualifiedName(link.table)} l
    where l.${link.fk(link.table).name} = ${childColumnSql(childFk)} and ${site} = ${SITE_GUC} and l.${link.active(link.table).name})`;
  return orFalse([linked, ...(link.unlessFlagged ?? []).map(notFlaggedAtThisSiteSql)].join(' and '));
};

// Guards a table without workspace columns: it reads what its parent reads and writes only under an owner it owns.
// With ownSiteRows a site reads and writes only the rows whose own site_id is its site, whatever its parent shows it;
// with appendOnly a row is never changed or deleted once written, going only with its owner's cascade
export const scopeFromOwnerPolicies = <
  const TTables extends readonly PgTable[],
  TLink extends PgTable = PgTable,
>(options: {
  owner: PgTable;
  fk: AnyPgColumn;
  through?: ScopeHops<TTables>;
  ownerIs?: keyof typeof OWNER_WRITE_CONDITIONS;
  siteInsertsThrough?: SiteInsertLink<TLink>;
  purchasingGroups?: boolean;
  parentPurchasingGroups?: boolean;
  ownSiteRows?: boolean;
  appendOnly?: boolean;
}) => {
  const fk = options.fk.name;
  const owner = qualifiedName(options.owner);
  const hops = (options.through ?? []).map(resolveHop);
  const alias = (index: number) => (index === 0 ? 'p' : `p${index + 1}`);

  // The direct parent (the owner itself when there are no hops), and the joins from it up to the owner
  const parent = hops.length > 0 ? `${hops[0].table} ${alias(0)}` : `${owner} o`;
  const parentMatch = hops.length > 0 ? `${alias(0)}.id = ${fk}` : `o.id = ${fk}`;
  const joinsToOwner = hops
    .map((hop, index) => {
      const next = hops[index + 1];
      const target = next ? `${next.table} ${alias(index + 1)}` : `${owner} o`;
      const targetAlias = next ? alias(index + 1) : 'o';
      return ` join ${target} on ${targetAlias}.id = ${alias(index)}.${hop.column}`;
    })
    .join('');

  const forCallerGroups = options.purchasingGroups ? ` and (${purchasingOrgSiteDocumentGroupSql()})` : '';
  const forParentCallerGroups = options.parentPurchasingGroups
    ? ` and (${purchasingOrgSiteDocumentGroupSql(alias(0))})`
    : '';
  const ownSite = options.ownSiteRows ? ownSiteRowsCondition() : undefined;
  const forOwnSite = ownSite ? ` and ${orFalse(ownSite.sql)}` : '';
  const ownerWrite = options.ownerIs
    ? orFalse(OWNER_WRITE_CONDITIONS[options.ownerIs]('o'))
    : ownerWriteSqlFor(options.owner, 'o');

  // Reading needs only the parent, whose own policies already hide what this workspace cannot see; writing must reach
  // the owner and test ownership there, or a workspace could change what it merely sees
  const readableSql = `exists (select 1 from ${parent} where ${parentMatch})`;
  const ownedSql = `exists (select 1 from ${parent}${joinsToOwner} where ${parentMatch} and ${ownerWrite}${forParentCallerGroups})${forCallerGroups}${forOwnSite}`;
  const owned = sql.raw(ownedSql);
  const insertable = options.siteInsertsThrough
    ? sql.raw(anyOf(ownedSql, linkedAtThisSiteSql(options.fk, options.siteInsertsThrough)))
    : owned;

  return [
    orgIsolationPolicy(),
    ...(ownSite
      ? workspaceReadPolicies('reach_read', `${readableSql}${forOwnSite}`, ownSite)
      : [pgPolicy('reach_read', { as: 'restrictive', for: 'select', using: sql.raw(readableSql) })]),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: insertable }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: options.appendOnly ? sql`false` : owned }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: options.appendOnly ? sql`false` : owned }),
  ];
};

type ActivitySubject = ActivitySubjectConfig & { ownerIs?: keyof typeof OWNER_WRITE_CONDITIONS | 'organization' };

type ActivityOwnerColumns = {
  subjectType: AnyPgColumn;
  subjectId: AnyPgColumn;
  legalEntityId: AnyPgColumn;
  siteId: AnyPgColumn;
  purchasingOrganizationId: AnyPgColumn;
};

// Which activities a workspace reads, by the owner each activity copied from its record: its own, those above it and
// those below it, as it reads the records themselves; an activity outlives its record, so this never reads the record
const activityReadCondition = (table: ActivityOwnerColumns) => {
  const le = childColumnSql(table.legalEntityId);
  const site = childColumnSql(table.siteId);
  const po = childColumnSql(table.purchasingOrganizationId);
  const organizations = `${le} is null and ${site} is null and ${po} is null`;
  const servingPurchasingOrg = `${po} is null or ${po} = any(${SERVING_PURCHASING_ORG_IDS})`;
  return byWorkspace([
    forSite(
      orFalse(
        anyOf(
          `${site} = ${SITE_GUC}`,
          `${site} is null and (${le} is null or ${le} = ${LE_GUC}) and (${servingPurchasingOrg})`,
        ),
      ),
    ),
    forPurchasingOrg(orFalse(anyOf(`${po} = ${PURCHASING_ORG_GUC}`, organizations))),
    forLegalEntity(orFalse(anyOf(`${le} = ${LE_GUC}`, `${po} = any(${SERVING_PURCHASING_ORG_IDS})`, organizations))),
    forOrg('true'),
  ]);
};

// Renders a CASE on an activity's record type, one branch per record type the service records, refusing any other; it
// reads the type as text so a migration can add a record type and its branch together (Postgres refuses a new enum
// value used before the transaction adding it commits)
const bySubjectTypeSql = (
  subjectType: AnyPgColumn,
  subjects: Record<string, ActivitySubject>,
  branch: (subject: ActivitySubject) => string,
) => {
  const branches = Object.entries(subjects).map(([type, subject]) => {
    if (!/^[A-Z][A-Z_]*$/.test(type)) throw new Error(`Activity record type ${type} must be UPPER_SNAKE.`);
    return ` when '${type}' then ${branch(subject)}`;
  });
  return `case ${childColumnSql(subjectType)}::text${branches.join('')} else false end`;
};

// Passes when an activity's owner columns are its record's: each column the record has equals it, the others are empty
const sameOwnerSql = (table: ActivityOwnerColumns, scope: ActivitySubjectConfig['scope']) =>
  (['legalEntityId', 'siteId', 'purchasingOrganizationId'] as const)
    .map((key) => {
      const column = scope[key];
      return column
        ? `${childColumnSql(table[key])} is not distinct from o.${column.name}`
        : `${childColumnSql(table[key])} is null`;
    })
    .join(' and ');

// Guards a service's one activity log, whose rows point at records of several tables by record type and id: a row reads
// by the owner it copied from its record (so it still reads once the record is deleted), is added only to a record this
// workspace may write, with that record's owner, and is never changed or deleted
export const activityPolicies = (options: {
  table: ActivityOwnerColumns;
  subjects: Record<string, ActivitySubject>;
}) => {
  const { table, subjects } = options;
  const subjectId = childColumnSql(table.subjectId);
  const ownedSql = bySubjectTypeSql(table.subjectType, subjects, (subject) => {
    const ownerWrite =
      subject.ownerIs === 'organization'
        ? 'true'
        : subject.ownerIs
          ? orFalse(OWNER_WRITE_CONDITIONS[subject.ownerIs]('o'))
          : ownerWriteSqlFor(subject.table, 'o');
    return `exists (select 1 from ${qualifiedName(subject.table)} o where o.${subject.id.name} = ${subjectId} and ${ownerWrite} and ${sameOwnerSql(table, subject.scope)})`;
  });
  const readable = activityReadCondition(table);
  return [
    orgIsolationPolicy(),
    ...workspaceReadPolicies('reach_read', readable.sql, readable),
    pgPolicy('owner_insert', { as: 'restrictive', for: 'insert', withCheck: sql.raw(ownedSql) }),
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: sql`false` }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: sql`false` }),
  ];
};
