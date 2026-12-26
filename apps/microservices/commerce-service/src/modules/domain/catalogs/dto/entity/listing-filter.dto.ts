import Decimal from '@vritti/api-sdk/decimal';
import { type PropertyType, PropertyTypeValues } from '@/db/schema';

// One value of one property across a catalog's listings, with how many variants show it
export interface ListingFilterRow {
  code: string;
  name: string;
  type: PropertyType;
  isVariant: boolean;
  sortOrder: number;
  unitSymbol: string | null;
  unitName: string | null;
  valueKey: string;
  valueLabel: string;
  valueSortOrder: number | null;
  baseNumber: string | null;
  date: string | null;
  count: number;
}

export class ListingFilterValueDto {
  key: string;
  label: string;
  count: number;
}

export class ListingFilterDto {
  code: string;
  name: string;
  type: PropertyType;
  isVariant: boolean;
  sortOrder: number;
  // The unit a number filter's range is in: the base unit of the property's unit group
  unit: { symbol: string; name: string } | null;
  // The smallest and largest value on sale: a number in `unit`, or a date
  min: string | null;
  max: string | null;
  values: ListingFilterValueDto[];

  // Groups the rows of each property, its values smallest or earliest first and a list's in the list's order
  static group(rows: ListingFilterRow[]): ListingFilterDto[] {
    const groups = new Map<string, { filter: ListingFilterDto; rows: ListingFilterRow[] }>();
    for (const row of rows) {
      let group = groups.get(row.code);
      if (!group) {
        const filter = new ListingFilterDto();
        filter.code = row.code;
        filter.name = row.name;
        filter.type = row.type;
        filter.isVariant = row.isVariant;
        filter.sortOrder = row.sortOrder;
        filter.unit =
          row.unitSymbol !== null && row.unitName !== null ? { symbol: row.unitSymbol, name: row.unitName } : null;
        group = { filter, rows: [] };
        groups.set(row.code, group);
      }
      group.rows.push(row);
    }
    return [...groups.values()].map(({ filter, rows: own }) => {
      const sorted = [...own].sort(ListingFilterDto.byValue);
      const range = ListingFilterDto.rangeOf(filter.type, sorted);
      filter.min = range.min;
      filter.max = range.max;
      filter.values = sorted.map((row) => ({ key: row.valueKey, label: row.valueLabel, count: row.count }));
      return filter;
    });
  }

  private static rangeOf(type: PropertyType, sorted: ListingFilterRow[]): { min: string | null; max: string | null } {
    const first = sorted.at(0);
    const last = sorted.at(-1);
    if (!first || !last) return { min: null, max: null };
    if (type === PropertyTypeValues.NUMBER) return { min: first.baseNumber, max: last.baseNumber };
    if (type === PropertyTypeValues.DATE) return { min: first.date, max: last.date };
    return { min: null, max: null };
  }

  private static byValue(a: ListingFilterRow, b: ListingFilterRow): number {
    if (a.valueSortOrder !== null && b.valueSortOrder !== null && a.valueSortOrder !== b.valueSortOrder) {
      return a.valueSortOrder - b.valueSortOrder;
    }
    if (a.baseNumber !== null && b.baseNumber !== null) return new Decimal(a.baseNumber).comparedTo(b.baseNumber);
    if (a.date !== null && b.date !== null) return a.date.localeCompare(b.date);
    return a.valueLabel.localeCompare(b.valueLabel);
  }
}
