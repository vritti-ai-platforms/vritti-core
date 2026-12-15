import { getColumnTable, getTableName, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, getTableConfig, type PgTable, pgPolicy } from '@vritti/api-sdk/drizzle-pg-core';
import { anyOf, columnNames, orFalse, qualifiedName } from './building-blocks';
import { orgIsolationPolicy } from './policies';
import { ownSiteRowsCondition } from './read-conditions';
import { SITE_GUC } from './settings';
import { workspaceReadPolicies } from './workspace-condition';
import {
  legalEntityWriteSql,
  legalEntityWritesSitesSql,
  ownedByThisWorkspaceSql,
  purchasingOrgSiteDocumentGroupSql,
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
// With ownSiteRows a site reads and writes only the rows whose own site_id is its site, whatever its parent shows it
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
    pgPolicy('owner_update', { as: 'restrictive', for: 'update', using: owned }),
    pgPolicy('owner_delete', { as: 'restrictive', for: 'delete', using: owned }),
  ];
};
