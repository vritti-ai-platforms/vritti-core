import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { type FilterCondition, FilterOperators } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { MoveTypeValues } from '@vritti/api-sdk/ordering';
import type { InventoryItemSourcingRule, SourcingRule } from '@/db/schema';
import type { SourcingRulesDomainRepository } from '../repositories/sourcing-rules.repository';
import type { SourcingTimelineRepository, SourcingTimelineRow } from '../repositories/sourcing-timeline.repository';
import { SourcingRulesDomainService } from './sourcing-rules.service';

const ITEM = 'item-1';
const SITE = 'site-1';

type Seed = { id: string; supplierId: string; rule: SourcingRule; sortKey: string | null; from?: string; to?: string };

// A repository that keeps the item's rules at the site in memory and applies writes to them
function setup(seed: Seed[], options: { selling?: string[]; notOrderable?: string[]; siteItself?: string } = {}) {
  let next = 0;
  const rows: InventoryItemSourcingRule[] = seed.map((rule) => ({
    id: rule.id,
    organizationId: 'org-1',
    legalEntityId: 'le-1',
    siteId: SITE,
    supplierId: rule.supplierId,
    inventoryItemId: ITEM,
    rule: rule.rule,
    sortKey: rule.sortKey,
    validFrom: rule.from ?? null,
    validTo: rule.to ?? null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  }));
  const suppliers = ['A', 'B', 'C', 'D'].map(
    (id): SourcingTimelineRow => ({
      supplierId: id,
      supplierName: `Supplier ${id}`,
      supplierCode: id.toLowerCase(),
      inventoryItemId: ITEM,
      inventoryItemName: 'Item 1',
      unitSymbols: ['kg'],
      orderable: !(options.notOrderable ?? []).includes(id),
      sourcingRulesRequired: false,
      siteSourcingRulesRequired: false,
      ruleOnAsOf: null,
      positionOnAsOf: null,
    }),
  );
  const repository = {
    findOfItemAtSite: jest.fn(async () => rows.map((row) => ({ ...row }))),
    findOfItemsAtSite: jest.fn(async () => rows.map((row) => ({ ...row }))),
    findSuppliersSellingItem: jest.fn(async (_item: string, ids: string[]) =>
      ids.filter((id) => (options.selling ?? ids).includes(id)),
    ),
    isSiteAmong: jest.fn(async (_site: string, ids: string[]) =>
      options.siteItself === undefined ? false : ids.includes(options.siteItself),
    ),
    findNotOrderableAtSite: jest.fn(async (ids: string[]) =>
      suppliers
        .filter((s) => ids.includes(s.supplierId) && !s.orderable)
        .map((s) => ({ supplierName: s.supplierName })),
    ),
    deleteRules: jest.fn(async (ids: string[]) => {
      for (const id of ids)
        rows.splice(
          rows.findIndex((row) => row.id === id),
          1,
        );
    }),
    updateRule: jest.fn(async (id: string, data: Partial<InventoryItemSourcingRule>) => {
      Object.assign(rows.find((row) => row.id === id) ?? {}, data);
    }),
    insertRules: jest.fn(async (inserted: Partial<InventoryItemSourcingRule>[]) => {
      for (const row of inserted) {
        next += 1;
        rows.push({
          ...rows[0],
          ...row,
          id: `new-${next}`,
          siteId: SITE,
          inventoryItemId: ITEM,
        } as InventoryItemSourcingRule);
      }
    }),
  };
  const database = { runInTransaction: (fn: () => Promise<unknown>) => fn() } as unknown as PrimaryDatabaseService;
  // the table's rows come from SQL (filtered, sorted and paged there); here every supplier of the item, as given
  const timeline = {
    standingOn: jest.fn(() => ({})),
    fieldMap: jest.fn(() => ({})),
    positionOrder: jest.fn(() => []),
    findForTable: jest.fn(async () => ({ result: suppliers, count: suppliers.length })),
  };
  const service = new SourcingRulesDomainService(
    database,
    repository as unknown as SourcingRulesDomainRepository,
    timeline as unknown as SourcingTimelineRepository,
  );
  // A supplier's rules, oldest first, as "RULE key from–to"
  const rulesOf = (supplierId: string) =>
    rows
      .filter((row) => row.supplierId === supplierId)
      .sort((a, b) => ((a.validFrom ?? '') < (b.validFrom ?? '') ? -1 : 1))
      .map((row) => `${row.rule} ${row.sortKey ?? '-'} ${row.validFrom ?? '…'}–${row.validTo ?? '…'}`);
  return { service, repository, timeline, rows, rulesOf };
}

function state(
  options: { asOf?: string; window?: [string, string]; panel?: FilterCondition[]; search?: string; sort?: string } = {},
): TableState {
  return {
    filters: {
      panel: options.panel ?? [],
      context: [
        ...(options.asOf ? [{ field: 'asOf', operator: FilterOperators.EQUALS, value: options.asOf }] : []),
        ...(options.window ? [{ field: 'window', operator: FilterOperators.BETWEEN, value: options.window }] : []),
      ],
    },
    sort: options.sort ? [{ field: options.sort, direction: 'asc' }] : [],
    columnVisibility: {},
    columnOrder: [],
    columnSizing: {},
    columnPinning: { left: [], right: [] },
    lockedColumnSizing: false,
    density: 'normal',
    filterOrder: [],
    filterVisibility: {},
    search: options.search ? { columnId: 'all', value: options.search } : null,
    pagination: { limit: 20, offset: 0 },
  };
}

// A and B allowed always (A first)
const twoAllowed: Seed[] = [
  { id: 'a', supplierId: 'A', rule: 'ALLOWED', sortKey: 'a0' },
  { id: 'b', supplierId: 'B', rule: 'ALLOWED', sortKey: 'a1' },
];

beforeAll(() => Logger.overrideLogger(false));

describe('SourcingRulesDomainService.create', () => {
  it('puts a new allowed supplier last and writes only its rule', async () => {
    const { service, repository, rulesOf } = setup(twoAllowed);
    await service.create({ inventoryItemId: ITEM, supplierIds: ['C'], rule: 'ALLOWED' }, SITE);
    expect(rulesOf('C')).toEqual(['ALLOWED a2 …–…']);
    expect(repository.updateRule).not.toHaveBeenCalled();
  });

  it('splits only the supplier’s own rule around a dated block', async () => {
    const { service, rulesOf } = setup(twoAllowed);
    await service.create(
      { inventoryItemId: ITEM, supplierIds: ['A'], rule: 'BLOCKED', validFrom: '2027-03-01', validTo: '2027-03-31' },
      SITE,
    );
    expect(rulesOf('A')).toEqual([
      'ALLOWED a0 …–2027-02-28',
      'BLOCKED - 2027-03-01–2027-03-31',
      'ALLOWED a0 2027-04-01–…',
    ]);
    expect(rulesOf('B')).toEqual(['ALLOWED a1 …–…']);
  });

  it('sends two newcomers last in the order they were picked', async () => {
    const { service, rulesOf } = setup(twoAllowed);
    await service.create({ inventoryItemId: ITEM, supplierIds: ['C', 'D'], rule: 'ALLOWED' }, SITE);
    expect(rulesOf('C')).toEqual(['ALLOWED a2 …–…']);
    expect(rulesOf('D')).toEqual(['ALLOWED a3 …–…']);
  });

  it('refuses a supplier that does not sell the item, and a period that ends before it starts', async () => {
    await expect(
      setup(twoAllowed, { selling: [] }).service.create(
        { inventoryItemId: ITEM, supplierIds: ['C'], rule: 'ALLOWED' },
        SITE,
      ),
    ).rejects.toThrow();
    await expect(
      setup(twoAllowed).service.create(
        { inventoryItemId: ITEM, supplierIds: ['C'], rule: 'ALLOWED', validFrom: '2027-02-01', validTo: '2027-01-01' },
        SITE,
      ),
    ).rejects.toThrow();
  });
  it("refuses the site's own internal supplier: a site never supplies itself", async () => {
    const { service, repository } = setup(twoAllowed, { siteItself: 'C' });
    await expect(
      service.create({ inventoryItemId: ITEM, supplierIds: ['C'], rule: 'ALLOWED' }, SITE),
    ).rejects.toMatchObject({ response: expect.objectContaining({ label: "A Site Doesn't Supply Itself" }) });
    expect(repository.insertRules).not.toHaveBeenCalled();
  });
});

describe('SourcingRulesDomainService.update and delete', () => {
  it('keeps an allowed rule’s place when its period changes, as an update of that rule', async () => {
    const { service, repository, rulesOf } = setup(twoAllowed);
    await service.update({ inventoryItemId: ITEM, id: 'b', rule: 'ALLOWED', validFrom: '2027-01-01' }, SITE);
    expect(rulesOf('B')).toEqual(['ALLOWED a1 2027-01-01–…']);
    expect(repository.insertRules).toHaveBeenCalledWith([]);
  });

  it('takes a supplier out of the order when its rule becomes blocked; the others close up', async () => {
    const { service, rulesOf } = setup(twoAllowed);
    await service.update({ inventoryItemId: ITEM, id: 'a', rule: 'BLOCKED' }, SITE);
    expect(rulesOf('A')).toEqual(['BLOCKED - …–…']);
    const { result } = await service.findTimelineForTable(
      { inventoryItemId: ITEM },
      SITE,
      state({ asOf: '2027-01-15' }),
    );
    expect(result.find((row) => row.supplierId === 'B')?.segments.map((segment) => segment.position)).toEqual([1]);
  });

  it('deletes a rule, leaving its period not set', async () => {
    const { service, rulesOf } = setup(twoAllowed);
    await service.delete({ inventoryItemId: ITEM, id: 'b' }, SITE);
    expect(rulesOf('B')).toEqual([]);
  });

  it('refuses a rule that is not the item’s at the site', async () => {
    await expect(setup(twoAllowed).service.delete({ inventoryItemId: ITEM, id: 'nope' }, SITE)).rejects.toThrow();
  });
});

describe('SourcingRulesDomainService.move', () => {
  it('moves only the dragged supplier, from the day, with one split', async () => {
    const { service, rulesOf } = setup(twoAllowed);
    await service.move(
      { inventoryItemId: ITEM, supplierId: 'A', anchorSupplierId: 'B', type: MoveTypeValues.AFTER, from: '2027-01-01' },
      SITE,
    );
    expect(rulesOf('A')).toEqual(['ALLOWED a0 …–2026-12-31', 'ALLOWED a2 2027-01-01–…']);
    expect(rulesOf('B')).toEqual(['ALLOWED a1 …–…']);
  });

  it('refuses a move with a supplier that has no place in the order on the day', async () => {
    const { service } = setup([...twoAllowed, { id: 'c', supplierId: 'C', rule: 'BLOCKED', sortKey: null }]);
    await expect(
      service.move(
        {
          inventoryItemId: ITEM,
          supplierId: 'C',
          anchorSupplierId: 'A',
          type: MoveTypeValues.BEFORE,
          from: '2027-01-01',
        },
        SITE,
      ),
    ).rejects.toThrow();
  });

  it('applies a move by default over the stretch the dragged order holds for', async () => {
    const { service } = setup([
      ...twoAllowed,
      { id: 'c', supplierId: 'C', rule: 'ALLOWED', sortKey: 'Zz', from: '2027-01-01', to: '2027-01-31' },
    ]);
    await expect(service.findMoveDefaults(ITEM, SITE, '2026-12-12')).resolves.toEqual({
      from: null,
      until: '2026-12-31',
    });
    await expect(service.findMoveDefaults(ITEM, SITE, '2027-01-15')).resolves.toEqual({
      from: '2027-01-01',
      until: '2027-01-31',
    });
  });

  it('reorders indefinite rules from the start without splitting them', async () => {
    const { service, rulesOf } = setup(twoAllowed);
    await service.move(
      { inventoryItemId: ITEM, supplierId: 'A', anchorSupplierId: 'B', type: MoveTypeValues.AFTER, from: null },
      SITE,
    );
    expect(rulesOf('A')).toEqual(['ALLOWED a2 …–…']);
    expect(rulesOf('B')).toEqual(['ALLOWED a1 …–…']);
  });
});

describe('SourcingRulesDomainService.findTimelineForTable', () => {
  // C is first in January only; D is blocked
  const seed: Seed[] = [
    ...twoAllowed,
    { id: 'c', supplierId: 'C', rule: 'ALLOWED', sortKey: 'Zz', from: '2027-01-01', to: '2027-01-31' },
    { id: 'd', supplierId: 'D', rule: 'BLOCKED', sortKey: null },
  ];

  it('cuts a supplier’s rules where its place changes', async () => {
    const { service } = setup(seed);
    const { result } = await service.findTimelineForTable(
      { inventoryItemId: ITEM },
      SITE,
      state({ asOf: '2026-12-12' }),
    );
    const a = result.find((row) => row.supplierId === 'A');
    expect(a?.segments.map((s) => `${s.position} ${s.from ?? '…'}–${s.to ?? '…'}`)).toEqual([
      '1 …–2026-12-31',
      '2 2027-01-01–2027-01-31',
      '1 2027-02-01–…',
    ]);
  });

  it('reads the standing on the as-of day, and orders by place unless another column is sorted', async () => {
    const { service, timeline } = setup(seed);
    await service.findTimelineForTable({ inventoryItemId: ITEM }, SITE, state({ asOf: '2027-01-15' }));
    expect(timeline.standingOn).toHaveBeenCalledWith(SITE, '2027-01-15');
    expect(timeline.positionOrder).toHaveBeenCalledTimes(1);
    await service.findTimelineForTable({ inventoryItemId: ITEM }, SITE, state({ sort: 'supplierName' }));
    expect(timeline.positionOrder).toHaveBeenCalledTimes(1);
  });
});

describe('SourcingRulesDomainService.findTimelineForTable for a supplier', () => {
  it('lists the supplier’s items, each with its place in that item’s order', async () => {
    const { service, repository, timeline } = setup(twoAllowed);
    const asItem = (supplierId: string): SourcingTimelineRow => ({
      supplierId,
      supplierName: `Supplier ${supplierId}`,
      supplierCode: supplierId.toLowerCase(),
      inventoryItemId: ITEM,
      inventoryItemName: 'Item 1',
      unitSymbols: ['kg'],
      orderable: true,
      sourcingRulesRequired: null,
      siteSourcingRulesRequired: false,
      ruleOnAsOf: 'ALLOWED',
      positionOnAsOf: 2,
    });
    timeline.findForTable.mockResolvedValueOnce({ result: [asItem('B')], count: 1 });
    const { result } = await service.findTimelineForTable({ supplierId: 'B' }, SITE, state({ asOf: '2027-01-15' }));
    expect(result.map((row) => `${row.key} #${row.positionOnAsOf} ${row.segments.length}`)).toEqual(['B:item-1 #2 1']);
    // no window in the table's context: every day, plus the as-of day
    expect(repository.findOfItemsAtSite).toHaveBeenCalledWith([ITEM], SITE, { window: null, asOf: '2027-01-15' });
  });

  it('reads only the rules the saved window and as-of day show', async () => {
    const { service, repository } = setup(twoAllowed);
    await service.findTimelineForTable(
      { inventoryItemId: ITEM },
      SITE,
      state({ asOf: '2026-12-12', window: ['2026-11-01', '2027-10-31'] }),
    );
    expect(repository.findOfItemsAtSite).toHaveBeenCalledWith([ITEM], SITE, {
      window: { from: '2026-11-01', to: '2027-10-31' },
      asOf: '2026-12-12',
    });
  });
});

describe('SourcingRulesDomainService previews', () => {
  it('lists every supplier whose rules or place a change alters, before and after, without writing', async () => {
    const { service, repository } = setup(twoAllowed, { notOrderable: ['C'] });
    const preview = await service.findAddPreview(
      { inventoryItemId: ITEM, supplierIds: ['C'], rule: 'ALLOWED', validFrom: '2027-01-01' },
      SITE,
    );
    expect(preview.changes.map((change) => change.supplierId)).toEqual(['C']);
    expect(preview.notOrderableSupplierNames).toEqual(['Supplier C']);
    const move = await service.findMovePreview(
      {
        inventoryItemId: ITEM,
        supplierId: 'B',
        anchorSupplierId: 'A',
        type: MoveTypeValues.BEFORE,
        from: '2027-01-01',
      },
      SITE,
    );
    expect(move.changes.map((change) => change.supplierId).sort()).toEqual(['A', 'B']);
    expect(repository.insertRules).not.toHaveBeenCalled();
    expect(repository.updateRule).not.toHaveBeenCalled();
  });
});
