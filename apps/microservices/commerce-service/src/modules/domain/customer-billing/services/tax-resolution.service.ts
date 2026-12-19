import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { TaxBaseValues, TaxCalculationValues, TaxJurisdictionCheckValues, TaxTreatmentValues } from '@/db/schema';
import type { ResolvedComponentTax, ResolvedLineTaxes } from '../dto/entity/resolved-taxes.dto';
import type { ResolveTaxesInput, ResolveTaxesLineInput } from '../dto/request/resolve-taxes.dto';
import {
  type TaxClassMappingRow,
  type TaxJurisdictionLink,
  type TaxRateRow,
  TaxResolutionDomainRepository,
} from '../repositories/tax-resolution.repository';

export const TaxProblemValues = {
  NO_TAX_CLASS: 'NO_TAX_CLASS',
  NO_TAX_GROUP: 'NO_TAX_GROUP',
  NO_TAX_RATE: 'NO_TAX_RATE',
  UNSUPPORTED_RATE: 'UNSUPPORTED_RATE',
} as const;

export type TaxProblem = (typeof TaxProblemValues)[keyof typeof TaxProblemValues];

const TAX_PROBLEM_MESSAGES: Record<TaxProblem, string> = {
  NO_TAX_CLASS: 'No tax class',
  NO_TAX_GROUP: 'No tax group',
  NO_TAX_RATE: 'No tax rate',
  UNSUPPORTED_RATE: 'Unsupported tax rate',
};

const TAX_PROBLEM_DETAILS: Record<TaxProblem, string> = {
  NO_TAX_CLASS: 'no tax class',
  NO_TAX_GROUP: 'its tax class has no tax group',
  NO_TAX_RATE: 'its tax group has no rate in force',
  UNSUPPORTED_RATE: 'its tax group has an amount-per-measure or tax-on-tax rate, not yet supported',
};

interface LineProblem {
  index: number;
  itemName: string;
  problem: TaxProblem;
}

type LineOutcome = { resolved: ResolvedLineTaxes } | { problem: TaxProblem };

@Injectable()
export class TaxResolutionDomainService {
  constructor(private readonly repository: TaxResolutionDomainRepository) {}

  // Taxes each line: its class's group in the country on the tax date, then the group's rates that apply at the place of
  // supply, each component rounded half up per line; refuses with every line it cannot tax
  async resolve(input: ResolveTaxesInput): Promise<ResolvedLineTaxes[]> {
    const taxClassIds = [...new Set(input.lines.flatMap((line) => (line.taxClassId ? [line.taxClassId] : [])))];
    const mappings = await this.repository.findClassMappings(input.countryCode, taxClassIds, input.taxDate);
    const taxGroupIds = [...new Set(mappings.map((mapping) => mapping.taxGroupId))];
    const [rates, links] = await Promise.all([
      this.repository.findRates(taxGroupIds, input.taxDate),
      input.placeOfSupplyJurisdictionId
        ? this.repository.findJurisdictionLinks(input.countryCode)
        : Promise.resolve<TaxJurisdictionLink[]>([]),
    ]);
    const chain = this.jurisdictionChain(input.placeOfSupplyJurisdictionId, links);

    const resolved: ResolvedLineTaxes[] = [];
    const problems: LineProblem[] = [];
    input.lines.forEach((line, index) => {
      const outcome = this.resolveLine(line, input, mappings, rates, chain);
      if ('problem' in outcome) problems.push({ index, itemName: line.itemName, problem: outcome.problem });
      else resolved.push(outcome.resolved);
    });
    if (problems.length > 0) this.refuse(input, problems);
    return resolved;
  }

  // Taxes one line, or names why it cannot be taxed
  private resolveLine(
    line: ResolveTaxesLineInput,
    input: ResolveTaxesInput,
    mappings: TaxClassMappingRow[],
    rates: TaxRateRow[],
    chain: string[],
  ): LineOutcome {
    if (!line.taxClassId) return { problem: TaxProblemValues.NO_TAX_CLASS };
    const mapping = this.pickMapping(
      mappings.filter((candidate) => candidate.taxClassId === line.taxClassId),
      line.unitPrice,
      input.currencyCode,
    );
    if (!mapping) return { problem: TaxProblemValues.NO_TAX_GROUP };

    const rows = this.pickRates(
      rates.filter((rate) => rate.taxGroupId === mapping.taxGroupId),
      chain,
      input.sameJurisdiction,
    );
    if (rows.length === 0 && mapping.treatment === TaxTreatmentValues.TAXABLE) {
      return { problem: TaxProblemValues.NO_TAX_RATE };
    }

    const taxes: ResolvedComponentTax[] = [];
    for (const row of rows) {
      if (row.calculation !== TaxCalculationValues.PERCENT || row.base !== TaxBaseValues.PRICE || row.rate === null) {
        return { problem: TaxProblemValues.UNSUPPORTED_RATE };
      }
      const rate = new Decimal(row.rate);
      taxes.push({
        taxComponentId: row.taxComponentId,
        componentCode: row.componentCode,
        componentName: row.componentName,
        rate: rate.toFixed(4),
        taxableValue: line.taxableValue,
        taxAmount: BigInt(
          new Decimal(line.taxableValue.toString())
            .times(rate)
            .div(100)
            .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
            .toFixed(0),
        ),
      });
    }

    return {
      resolved: {
        inventoryItemId: line.inventoryItemId,
        taxClassId: line.taxClassId,
        taxGroupId: mapping.taxGroupId,
        taxableValue: line.taxableValue,
        taxAmount: taxes.reduce((sum, tax) => sum + tax.taxAmount, 0n),
        taxes,
      },
    };
  }

  // Picks the class's mapping for a unit price: the tightest price limit the price is within, else the one without a
  // limit; a limit in another currency cannot be compared and does not apply
  private pickMapping(
    mappings: TaxClassMappingRow[],
    unitPrice: bigint,
    currencyCode: string,
  ): TaxClassMappingRow | undefined {
    const limited = mappings
      .filter(
        (mapping) =>
          mapping.maxUnitPrice !== null && mapping.currencyCode === currencyCode && unitPrice <= mapping.maxUnitPrice,
      )
      .sort((a, b) => ((a.maxUnitPrice as bigint) < (b.maxUnitPrice as bigint) ? -1 : 1));
    if (limited.length > 0) return limited[0];
    return mappings.find((mapping) => mapping.maxUnitPrice === null);
  }

  // Keeps the rows that apply at the place of supply and match the seller/place-of-supply relation, one per component:
  // the most specific jurisdiction wins, and on the same jurisdiction a row with a check wins over one without
  private pickRates(rows: TaxRateRow[], chain: string[], sameJurisdiction: boolean): TaxRateRow[] {
    const byComponent = new Map<string, { row: TaxRateRow; rank: number }>();
    for (const row of rows) {
      const depth = row.jurisdictionId === null ? chain.length : chain.indexOf(row.jurisdictionId);
      if (depth < 0) continue;
      if (row.jurisdictionCheck === TaxJurisdictionCheckValues.SAME && !sameJurisdiction) continue;
      if (row.jurisdictionCheck === TaxJurisdictionCheckValues.DIFFERENT && sameJurisdiction) continue;
      const rank = depth * 2 + (row.jurisdictionCheck === null ? 1 : 0);
      const current = byComponent.get(row.taxComponentId);
      if (!current || rank < current.rank) byComponent.set(row.taxComponentId, { row, rank });
    }
    return [...byComponent.values()].map(({ row }) => row);
  }

  // Walks the place of supply up through its parents, nearest first; no place of supply leaves only country-wide rows
  private jurisdictionChain(placeOfSupplyId: string | null, links: TaxJurisdictionLink[]): string[] {
    const parents = new Map(links.map((link) => [link.id, link.parentId]));
    const chain: string[] = [];
    let current: string | null | undefined = placeOfSupplyId;
    while (current && !chain.includes(current)) {
      chain.push(current);
      current = parents.get(current);
    }
    return chain;
  }

  // Refuses the document, naming each line that cannot be taxed and why
  private refuse(input: ResolveTaxesInput, problems: LineProblem[]): never {
    const items = problems.map(({ itemName, problem }) => `${itemName} (${TAX_PROBLEM_DETAILS[problem]})`).join(', ');
    throw new BadRequestException({
      label: 'No Tax Rate',
      detail: `Set up tax in ${input.countryCode} on ${input.taxDate} for: ${items}.`,
      errors: problems.map(({ index, problem }) => ({
        field: `lines.${index}.inventoryItemId`,
        message: TAX_PROBLEM_MESSAGES[problem],
      })),
    });
  }
}
