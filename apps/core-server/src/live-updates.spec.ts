import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const APPS = join(__dirname, '../..');
const WEB_HOOKS = join(APPS, 'web-mfs/commerce-mf/src/hooks');
const MOBILE = join(APPS, 'micro-apps/commerce-ma/src');
const read = (path: string) => readFileSync(path, 'utf8');

// Web queries their own saves read again
const RELOADED_BY_THEMSELVES = ['commerce/variant-options'];

// Mobile queries whose area is not rewritten yet. Take one out once its feature's cache.ts registers it
const NOT_LIVE_YET = [
  'GOODS_RECEIPTS_FEED_QUERY',
  'GOODS_RECEIPT_QUERY',
  'INVENTORY_ITEMS_QUERY',
  'INVENTORY_ITEM_LEDGER_QUERY',
  'INVENTORY_ITEM_LOCATIONS_QUERY',
  'INVENTORY_ITEM_QUANTS_QUERY',
  'INVENTORY_ITEM_QUERY',
  'INVENTORY_ITEM_STOCK_LEVELS_QUERY',
  'INVENTORY_ITEM_SUPPLIERS_QUERY',
  'INVENTORY_ITEM_UOM_CONVERSIONS_QUERY',
];

// See "Live updates" in .claude/rules/activity-log.md for how to fix a failure here
describe('Reading again what changed', () => {
  it('on the web, reaches every query: its key is in READERS of hooks/shared/invalidation.ts', () => {
    const invalidation = read(join(WEB_HOOKS, 'shared/invalidation.ts'));
    const readers = invalidation.slice(invalidation.indexOf('const READERS'));
    const isRead = (folder: string, name: string) =>
      [...invalidation.matchAll(/import \{([^}]+)\} from '@\/hooks\/([^']+)'/g)]
        .filter(([, , from]) => from === folder)
        .flatMap(([, names]) => names.split(',').map((imported) => imported.trim().split(' as ')))
        .some(([original, usedAs = original]) => original === name && new RegExp(`\\b${usedAs}\\b`).test(readers));
    const keys = globSync(join(WEB_HOOKS, '**/keys.ts')).flatMap((file) => {
      const folder = file.slice(WEB_HOOKS.length + 1, -'.ts'.length);
      const text = read(file);
      return [...text.matchAll(/export const (\w+) = \[('commerce'[^\]]*)\]/g)].map(([, name, parts]) => {
        // A key may be read by its parts alone, such as a feature's settings and its runs
        const made = [...text.matchAll(new RegExp(`export const (\\w+) = \\[\\.\\.\\.${name},`, 'g'))].map(
          ([, part]) => part,
        );
        return {
          key: parts.replace(/[' ]/g, '').replaceAll(',', '/'),
          covers: isRead(folder, name),
          isRead: isRead(folder, name) || made.some((part) => isRead(folder, part)),
        };
      });
    });
    const covers = keys.filter((key) => key.covers).map(({ key }) => `${key}/`);

    const missed = keys
      .filter((key) => !key.isRead && !covers.some((cover) => `${key.key}/`.startsWith(cover)))
      .map(({ key }) => key);

    expect(keys.length).toBeGreaterThan(40);
    expect([...new Set(missed)].sort()).toEqual(RELOADED_BY_THEMSELVES);
  });

  it("on mobile, reaches every query: it is in registerRecordQueries of its feature's cache.ts", () => {
    const queries = globSync(join(MOBILE, 'graphql/**/queries.ts')).flatMap((file) =>
      [...read(file).matchAll(/export const (\w+) = graphql/g)].map(([, name]) => name),
    );
    const registered = globSync(join(MOBILE, 'features/**/cache.ts'))
      .flatMap((file) => [...read(file).matchAll(/registerRecordQueries\(\{([\s\S]*?)\}\)/g)])
      .flatMap(([, body]) => body.match(/\w+_QUERY/g) ?? []);

    expect(registered.length).toBeGreaterThan(0);
    expect(queries.filter((query) => !registered.includes(query)).sort()).toEqual(NOT_LIVE_YET);
  });
});
