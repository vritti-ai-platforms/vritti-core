import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { TaxBaseValues, TaxCalculationValues, TaxTreatmentValues } from '@/db/schema';
import type { ResolvedComponentTax, ResolvedLineTaxes } from '../dto/entity/resolved-taxes.dto';
import type { LoadTaxRulesInput, ResolveTaxesInput, ResolveTaxesLineInput } from '../dto/request/resolve-taxes.dto';
import { TaxResolutionDomainRepository } from '../repositories/tax-resolution.repository';
import { TaxRuleBook } from '../resolution/tax-rule-book';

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

  // Reads a country's tax rules in force on a day: which tax group each class falls under, the groups' rates and
  // the country's jurisdictions. Any number of lines are then taxed from them without another query
  async loadRules(input: LoadTaxRulesInput): Promise<TaxRuleBook> {
    const [mappings, links] = await Promise.all([
      this.repository.findClassMappings(input.countryCode, input.taxClassIds, input.taxDate),
      this.repository.findJurisdictionLinks(input.countryCode),
    ]);
    const taxGroupIds = [...new Set(mappings.map((mapping) => mapping.taxGroupId))];
    const rates = await this.repository.findRates(taxGroupIds, input.taxDate);
    return new TaxRuleBook(mappings, rates, links);
  }

  // Taxes each line: its class's group in the country on the tax date, then the group's rates that apply where the
  // line ships from and is supplied, each component rounded half up per line; refuses with every line it cannot tax
  async resolve(input: ResolveTaxesInput): Promise<ResolvedLineTaxes[]> {
    const rules = await this.loadRules({
      countryCode: input.countryCode,
      taxDate: input.taxDate,
      taxClassIds: [...new Set(input.lines.flatMap((line) => (line.taxClassId ? [line.taxClassId] : [])))],
    });

    const resolved: ResolvedLineTaxes[] = [];
    const problems: LineProblem[] = [];
    input.lines.forEach((line, index) => {
      const outcome = this.resolveLine(line, input, rules);
      if ('problem' in outcome) problems.push({ index, itemName: line.itemName, problem: outcome.problem });
      else resolved.push(outcome.resolved);
    });
    if (problems.length > 0) this.refuse(input, problems);
    return resolved;
  }

  // Taxes one line, or names why it cannot be taxed
  private resolveLine(line: ResolveTaxesLineInput, input: ResolveTaxesInput, rules: TaxRuleBook): LineOutcome {
    if (!line.taxClassId) return { problem: TaxProblemValues.NO_TAX_CLASS };
    const option = TaxRuleBook.pick(
      rules.optionsFor({
        taxClassId: line.taxClassId,
        currencyCode: input.currencyCode,
        originJurisdictionId: input.originJurisdictionId,
        placeOfSupplyJurisdictionId: input.placeOfSupplyJurisdictionId,
      }),
      line.unitPrice,
    );
    if (!option) return { problem: TaxProblemValues.NO_TAX_GROUP };
    if (option.rates.length === 0 && option.treatment === TaxTreatmentValues.TAXABLE) {
      return { problem: TaxProblemValues.NO_TAX_RATE };
    }

    const taxes: ResolvedComponentTax[] = [];
    for (const row of option.rates) {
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
        taxGroupId: option.taxGroupId,
        taxableValue: line.taxableValue,
        taxAmount: taxes.reduce((sum, tax) => sum + tax.taxAmount, 0n),
        taxes,
      },
    };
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
