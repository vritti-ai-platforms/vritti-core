import { Injectable } from '@nestjs/common';
import type { FieldMap, MultiValueOperator, SortCondition } from '@vritti/api-sdk/conditions';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, exists, inArray, isNotNull, notInArray, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  inventoryItemSites,
  inventoryItemSourcingRules,
  inventoryItems,
  orderableAtRequestSite,
  otherThanSite,
  parties,
  type SourcingRule,
  SourcingRuleValues,
  siteRequiresSourcingRules,
  sourcingRuleInForce,
  supplierItems,
  suppliers,
  suppliesItem,
  uom,
} from '@/db/schema';

// Whose sourcing timeline a table reads: one item's suppliers, or one supplier's items
export type SourcingTimelineOf = { inventoryItemId: string } | { supplierId: string };

// What a timeline table's rule filter can pick: a rule, or no rule set
export const SourcingRuleStateValues = {
  ALLOWED: 'ALLOWED',
  BLOCKED: 'BLOCKED',
  NOT_SET: 'NOT_SET',
} as const;

// The position filter's last choice, standing for this position and every one after it
const POSITION_AND_AFTER = 4;

// One supplier's rules for one item at a site: a row of a sourcing timeline, with where the supplier stands on the
// as-of day
export type SourcingTimelineRow = {
  supplierId: string;
  supplierName: string;
  supplierCode: string;
  inventoryItemId: string;
  inventoryItemName: string;
  unitSymbols: string[];
  orderable: boolean;
  // whether the site requires a sourcing rule for the item, null where the site doesn't carry it
  sourcingRulesRequired: boolean | null;
  siteSourcingRulesRequired: boolean;
  ruleOnAsOf: SourcingRule | null;
  positionOnAsOf: number | null;
};

export type SourcingStanding = ReturnType<SourcingTimelineRepository['standingOn']>;

// The supplier sells the item to the request's site: one of our sites in its legal entity carrying it, any other supplier
// with a supplier item for it; in a purchasing org, either
const sells = suppliesItem(suppliers.id, inventoryItems.id);

// The units the supplier sells the item in, in the order it added them
const unitSymbols = new QueryBuilder()
  .select({ symbols: sql`coalesce(array_agg(${uom.symbol} order by ${supplierItems.createdAt}), '{}')` })
  .from(supplierItems)
  .innerJoin(uom, eq(uom.id, supplierItems.uomId))
  .where(and(eq(supplierItems.supplierId, suppliers.id), eq(supplierItems.inventoryItemId, inventoryItems.id)));

// Reads the rows of a sourcing timeline: every pair of an item and a supplier the timeline holds, paged, filtered and
// sorted in the query
@Injectable()
export class SourcingTimelineRepository extends PrimaryBaseRepository<typeof inventoryItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItems);
  }

  // Each supplier's rule at the site on the day, and its place in the item's order then: the allowed rules in force
  // that day by their order key
  standingOn(siteId: string, asOf: string) {
    return this.db
      .select({
        inventoryItemId: inventoryItemSourcingRules.inventoryItemId,
        supplierId: inventoryItemSourcingRules.supplierId,
        rule: inventoryItemSourcingRules.rule,
        position: sql<number | null>`case when ${inventoryItemSourcingRules.rule} = ${SourcingRuleValues.ALLOWED}
          then (row_number() over (
            partition by ${inventoryItemSourcingRules.inventoryItemId}, ${inventoryItemSourcingRules.rule}
            order by ${inventoryItemSourcingRules.sortKey}
          ))::int
        end`.as('position'),
      })
      .from(inventoryItemSourcingRules)
      .where(and(eq(inventoryItemSourcingRules.siteId, siteId), sourcingRuleInForce(inventoryItemSourcingRules, asOf)))
      .as('standing');
  }

  // The table's filters and search: the rule and position on the as-of day, and the names and code
  fieldMap(standing: SourcingStanding): FieldMap {
    const pick = (value: SQL, values: (string | number)[], operator: MultiValueOperator) =>
      operator === 'isAnyOf' ? inArray(value, values) : notInArray(value, values);
    return {
      supplierName: { column: parties.displayName, type: 'string' },
      supplierCode: { column: suppliers.code, type: 'string' },
      inventoryItemName: { column: inventoryItems.name, type: 'string' },
      rule: {
        multiExpression: (values, operator) =>
          pick(sql`coalesce(${standing.rule}::text, ${SourcingRuleStateValues.NOT_SET})`, values, operator),
        type: 'string',
      },
      position: {
        multiExpression: (values, operator) =>
          and(
            isNotNull(standing.position),
            pick(sql`least(${standing.position}, ${POSITION_AND_AFTER})`, values.map(Number), operator),
          ) as SQL,
        type: 'number',
      },
    };
  }

  // Orders by place in the order on the as-of day, then the blocked, then those with no rule
  positionOrder(standing: SourcingStanding, direction: SortCondition['direction']): SQL[] {
    const way = sql.raw(direction === 'desc' ? 'desc nulls first' : 'asc nulls last');
    return [sql`${standing.position} ${way}`, sql`${standing.rule} ${way}`];
  }

  // Returns one page of a sourcing timeline at the site: an item's suppliers (those that sell it or hold a rule for it
  // there) or a supplier's items (those it sells that the site carries, or holds a rule for there)
  findForTable(options: {
    of: SourcingTimelineOf;
    siteId: string;
    standing: SourcingStanding;
    where?: SQL;
    orderBy: SQL[];
    limit?: number;
    offset?: number;
  }): Promise<{ result: SourcingTimelineRow[]; count: number }> {
    const { of, siteId, standing } = options;
    const hasRule = exists(
      new QueryBuilder()
        .select({ one: sql`1` })
        .from(inventoryItemSourcingRules)
        .where(
          and(
            eq(inventoryItemSourcingRules.supplierId, suppliers.id),
            eq(inventoryItemSourcingRules.inventoryItemId, inventoryItems.id),
            eq(inventoryItemSourcingRules.siteId, siteId),
          ),
        ),
    );
    const onTimeline =
      'inventoryItemId' in of
        ? and(eq(inventoryItems.id, of.inventoryItemId), otherThanSite(siteId), or(sells, hasRule))
        : and(
            eq(suppliers.id, of.supplierId),
            otherThanSite(siteId),
            or(and(sells, isNotNull(inventoryItemSites.id)), hasRule),
          );
    return this.findAllAndCount<SourcingTimelineRow>({
      select: {
        supplierId: suppliers.id,
        supplierName: parties.displayName,
        supplierCode: suppliers.code,
        inventoryItemId: inventoryItems.id,
        inventoryItemName: inventoryItems.name,
        unitSymbols: sql<string[]>`(${unitSymbols})`,
        orderable: sql<boolean>`${orderableAtRequestSite(suppliers.id)}`,
        sourcingRulesRequired: inventoryItemSites.sourcingRulesRequired,
        siteSourcingRulesRequired: sql<boolean>`${siteRequiresSourcingRules(siteId)}`,
        ruleOnAsOf: standing.rule,
        positionOnAsOf: standing.position,
      },
      joins: [
        // every supplier beside each item; the where keeps the pairs on the timeline
        { table: suppliers, on: sql`true`, type: 'inner' },
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
        {
          table: inventoryItemSites,
          on: and(eq(inventoryItemSites.inventoryItemId, inventoryItems.id), eq(inventoryItemSites.siteId, siteId)),
        },
        {
          table: standing,
          on: and(eq(standing.inventoryItemId, inventoryItems.id), eq(standing.supplierId, suppliers.id)),
        },
      ],
      where: and(onTimeline, options.where),
      orderBy: [...options.orderBy, asc(parties.displayName), asc(inventoryItems.name), asc(suppliers.id)],
      limit: options.limit,
      offset: options.offset,
      countMode: 'window',
    });
  }
}
