import { type TaxJurisdictionCheck, TaxJurisdictionCheckValues, type TaxTreatment } from '@/db/schema';
import type { TaxClassMappingRow, TaxJurisdictionLink, TaxRateRow } from '../repositories/tax-resolution.repository';

// Where a line is taxed: its tax class, the currency its price is in, where it ships from and where it is supplied
export interface TaxRateQuery {
  taxClassId: string;
  currencyCode: string;
  originJurisdictionId: string | null;
  placeOfSupplyJurisdictionId: string | null;
}

// One tax group a class can fall under and the rates of it that apply; with a price limit it is for unit prices up to
// that limit only
export interface TaxRateOption {
  taxGroupId: string;
  treatment: TaxTreatment;
  maxUnitPrice: bigint | null;
  rates: TaxRateRow[];
}

// A country's tax rules on one day, read once and asked for any number of lines without another query
export class TaxRuleBook {
  private readonly parents: Map<string, string | null>;
  private readonly chains = new Map<string, string[]>();
  private readonly options = new Map<string, TaxRateOption[]>();

  constructor(
    private readonly mappings: TaxClassMappingRow[],
    private readonly rates: TaxRateRow[],
    links: TaxJurisdictionLink[],
  ) {
    this.parents = new Map(links.map((link) => [link.id, link.parentId]));
  }

  // The tax groups a class falls under at a place, tightest price limit first and the one without a limit last; a
  // limit in another currency cannot be compared and is left out
  optionsFor(query: TaxRateQuery): TaxRateOption[] {
    const key = [
      query.taxClassId,
      query.currencyCode,
      query.originJurisdictionId,
      query.placeOfSupplyJurisdictionId,
    ].join('|');
    const known = this.options.get(key);
    if (known) return known;

    const supplyChain = this.chainOf(query.placeOfSupplyJurisdictionId);
    const originChain = this.chainOf(query.originJurisdictionId);
    const sameJurisdiction = query.originJurisdictionId === query.placeOfSupplyJurisdictionId;
    const limited: (TaxRateOption & { maxUnitPrice: bigint })[] = [];
    const unlimited: TaxRateOption[] = [];
    for (const mapping of this.mappings) {
      if (mapping.taxClassId !== query.taxClassId) continue;
      const option = {
        taxGroupId: mapping.taxGroupId,
        treatment: mapping.treatment,
        rates: TaxRuleBook.pickRates(
          this.rates.filter((rate) => rate.taxGroupId === mapping.taxGroupId),
          supplyChain,
          originChain,
          sameJurisdiction,
        ),
      };
      if (mapping.maxUnitPrice === null) unlimited.push({ ...option, maxUnitPrice: null });
      else if (mapping.currencyCode === query.currencyCode) {
        limited.push({ ...option, maxUnitPrice: mapping.maxUnitPrice });
      }
    }
    limited.sort((a, b) => (a.maxUnitPrice < b.maxUnitPrice ? -1 : 1));
    const found = [...limited, ...unlimited.slice(0, 1)];
    this.options.set(key, found);
    return found;
  }

  // The option for a unit price: the tightest price limit the price is within, else the one without a limit
  static pick(options: TaxRateOption[], unitPrice: bigint): TaxRateOption | undefined {
    return options.find((option) => option.maxUnitPrice === null || unitPrice <= option.maxUnitPrice);
  }

  // Keeps the rows that apply where the line is supplied and where it ships from, one per component: the most specific
  // place of supply wins, then the most specific origin, then a row that checks the two against each other
  private static pickRates(
    rows: TaxRateRow[],
    supplyChain: string[],
    originChain: string[],
    sameJurisdiction: boolean,
  ): TaxRateRow[] {
    const byComponent = new Map<string, { row: TaxRateRow; rank: number }>();
    for (const row of rows) {
      const supplyDepth = TaxRuleBook.depthOf(row.jurisdictionId, supplyChain);
      const originDepth = TaxRuleBook.depthOf(row.originJurisdictionId, originChain);
      if (supplyDepth < 0 || originDepth < 0) continue;
      if (!TaxRuleBook.passes(row.jurisdictionCheck, sameJurisdiction)) continue;
      const rank = (supplyDepth * 1000 + originDepth) * 2 + (row.jurisdictionCheck === null ? 1 : 0);
      const current = byComponent.get(row.taxComponentId);
      if (!current || rank < current.rank) byComponent.set(row.taxComponentId, { row, rank });
    }
    return [...byComponent.values()].map(({ row }) => row);
  }

  // How far up a place's chain a row's jurisdiction sits; a row naming none is the least specific, one outside the
  // chain does not apply
  private static depthOf(jurisdictionId: string | null, chain: string[]): number {
    return jurisdictionId === null ? chain.length : chain.indexOf(jurisdictionId);
  }

  private static passes(check: TaxJurisdictionCheck | null, sameJurisdiction: boolean): boolean {
    if (check === TaxJurisdictionCheckValues.SAME) return sameJurisdiction;
    if (check === TaxJurisdictionCheckValues.DIFFERENT) return !sameJurisdiction;
    return true;
  }

  // Walks a place up through its parents, nearest first; no place leaves only the rows that name none
  private chainOf(jurisdictionId: string | null): string[] {
    if (jurisdictionId === null) return [];
    const known = this.chains.get(jurisdictionId);
    if (known) return known;
    const chain: string[] = [];
    let current: string | null | undefined = jurisdictionId;
    while (current && !chain.includes(current)) {
      chain.push(current);
      current = this.parents.get(current);
    }
    this.chains.set(jurisdictionId, chain);
    return chain;
  }
}
