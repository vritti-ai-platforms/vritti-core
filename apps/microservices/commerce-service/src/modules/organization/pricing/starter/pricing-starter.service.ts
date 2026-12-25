import type { CreatePriceElementDto } from '@domain/price-elements/dto/request/create-price-element.dto';
import { PriceElementsDomainService } from '@domain/price-elements/services/price-elements.service';
import { PriceSearchSequencesDomainService } from '@domain/price-search-sequences/services/price-search-sequences.service';
import { PricingSchemesDomainService } from '@domain/pricing-schemes/services/pricing-schemes.service';
import { Injectable, Logger } from '@nestjs/common';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  PriceCalculationValues,
  PriceElementKindValues,
  PriceElementSourceValues,
  PriceSearchWhatValues,
  PriceSearchWhoValues,
  PricingSchemeStepKindValues,
} from '@/db/schema';

const SEARCH_SEQUENCE = {
  code: 'most-specific-first',
  name: 'Most specific first',
  steps: [
    { who: PriceSearchWhoValues.CUSTOMER, what: PriceSearchWhatValues.ITEM },
    { who: PriceSearchWhoValues.SITE, what: PriceSearchWhatValues.ITEM },
    { who: PriceSearchWhoValues.PRICE_LIST, what: PriceSearchWhatValues.ITEM },
    { who: PriceSearchWhoValues.EVERYONE, what: PriceSearchWhatValues.ITEM },
    { who: PriceSearchWhoValues.EVERYONE, what: PriceSearchWhatValues.CATEGORY },
    { who: PriceSearchWhoValues.EVERYONE, what: PriceSearchWhatValues.EVERYTHING },
  ],
};

type StarterElement = Omit<CreatePriceElementDto, 'priceSearchSequenceId'>;

const price = (code: string, name: string, source: StarterElement['source']): StarterElement => ({
  code,
  name,
  kind: PriceElementKindValues.PRICE,
  source,
  calculation: PriceCalculationValues.AMOUNT_PER_UNIT,
});

const ELEMENTS: StarterElement[] = [
  price('price', 'Price', PriceElementSourceValues.RECORD),
  price('mrp', 'MRP', PriceElementSourceValues.MRP),
  price('cost', 'Cost', PriceElementSourceValues.COST),
  {
    code: 'trade-discount',
    name: 'Trade discount',
    kind: PriceElementKindValues.DISCOUNT,
    source: PriceElementSourceValues.RECORD,
    calculation: PriceCalculationValues.PERCENT,
  },
  {
    code: 'markup',
    name: 'Markup',
    kind: PriceElementKindValues.SURCHARGE,
    source: PriceElementSourceValues.RECORD,
    calculation: PriceCalculationValues.PERCENT,
  },
];

const SCHEMES = [
  { code: 'list-pricing', name: 'List pricing', base: 'price', adjustment: 'trade-discount' },
  { code: 'retail-pricing', name: 'Retail pricing', base: 'mrp', adjustment: 'trade-discount' },
  { code: 'cost-plus-pricing', name: 'Cost plus pricing', base: 'cost', adjustment: 'markup' },
];

// Adds the ready-made pricing setup an organization can start from, leaving alone whatever already holds its codes
@Injectable()
export class PricingStarterService {
  private readonly logger = new Logger(PricingStarterService.name);

  constructor(
    private readonly searchSequences: PriceSearchSequencesDomainService,
    private readonly elements: PriceElementsDomainService,
    private readonly schemes: PricingSchemesDomainService,
  ) {}

  async addStarterSetup(): Promise<SuccessResponseDto> {
    let added = 0;

    let sequenceId = await this.searchSequences.findIdByCode(SEARCH_SEQUENCE.code);
    if (!sequenceId) {
      sequenceId = (await this.searchSequences.create(SEARCH_SEQUENCE)).data.id;
      added += 1;
    }

    const elementIds = new Map<string, string>();
    for (const element of ELEMENTS) {
      let id = await this.elements.findIdByCode(element.code);
      if (!id) {
        const fromRecords = element.source === PriceElementSourceValues.RECORD;
        id = (await this.elements.create({ ...element, priceSearchSequenceId: fromRecords ? sequenceId : undefined }))
          .data.id;
        added += 1;
      }
      elementIds.set(element.code, id);
    }

    for (const scheme of SCHEMES) {
      if (await this.schemes.findIdByCode(scheme.code)) continue;
      await this.schemes.create({
        code: scheme.code,
        name: scheme.name,
        steps: [
          { stepNumber: 10, kind: PricingSchemeStepKindValues.ELEMENT, priceElementId: elementIds.get(scheme.base) },
          {
            stepNumber: 20,
            kind: PricingSchemeStepKindValues.ELEMENT,
            priceElementId: elementIds.get(scheme.adjustment),
            fromStepNumber: 10,
          },
          { stepNumber: 30, kind: PricingSchemeStepKindValues.SUBTOTAL, label: 'Net price' },
        ],
      });
      added += 1;
    }

    this.logger.log(`Added starter pricing setup: ${added} records`);
    return {
      success: true,
      message:
        added === 0
          ? 'The starter setup is already in place.'
          : `Starter setup added: ${pluralize('record', added, true)}.`,
    };
  }
}
