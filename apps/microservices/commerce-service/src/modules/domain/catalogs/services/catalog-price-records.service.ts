import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, eq } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  catalogPriceRecords,
  offeringVariants,
  PriceCalculationValues,
  PriceElementSourceValues,
  type PriceSearchWhat,
  PriceSearchWhatValues,
  type PriceSearchWho,
  PriceSearchWhoValues,
  priceElements,
} from '@/db/schema';
import { CatalogPriceRecordDto, type CatalogPriceRecordRow } from '../dto/entity/catalog-price-record.dto';
import type { CreateCatalogPriceRecordDto, UpdateCatalogPriceRecordDto } from '../dto/request/catalog-price-record.dto';
import {
  CatalogPriceRecordsDomainRepository,
  type RecordElementRef,
  type RecordKey,
} from '../repositories/catalog-price-records.repository';
import { CatalogsDomainService } from './catalogs.service';

type RecordValue =
  | { amount: bigint; currencyCode: string; percent: null }
  | { amount: null; currencyCode: null; percent: number };

@Injectable()
export class CatalogPriceRecordsDomainService {
  private readonly logger = new Logger(CatalogPriceRecordsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    priceElementId: { column: catalogPriceRecords.priceElementId, type: 'string' },
    priceElementName: { column: priceElements.name, type: 'string' },
    variantCode: { column: offeringVariants.code, type: 'string' },
    partyId: { column: catalogPriceRecords.partyId, type: 'string' },
    siteId: { column: catalogPriceRecords.siteId, type: 'string' },
    priceListId: { column: catalogPriceRecords.priceListId, type: 'string' },
    categoryId: { column: catalogPriceRecords.categoryId, type: 'string' },
    validFrom: { column: catalogPriceRecords.validFrom, type: 'string' },
    validTo: { column: catalogPriceRecords.validTo, type: 'string' },
  };

  constructor(
    private readonly repository: CatalogPriceRecordsDomainRepository,
    private readonly catalogs: CatalogsDomainService,
  ) {}

  // Adds a price record to a catalog: one value of one price element, for one who-and-what, over a period
  async create(
    data: CreateCatalogPriceRecordDto,
    deliveringSiteIds: string[],
  ): Promise<CreateResponseDto<{ id: string }>> {
    const catalog = await this.catalogs.requireCatalog(data.catalogId);
    const element = await this.requireRecordElement(data.priceElementId, catalog.pricingSchemeId);

    const who = CatalogPriceRecordsDomainService.whoOf(data);
    const what = CatalogPriceRecordsDomainService.whatOf(data);
    if (
      !element.priceSearchSequenceId ||
      !(await this.repository.sequenceSearches(element.priceSearchSequenceId, who, what))
    ) {
      throw new BadRequestException({
        label: 'Never Looked Up',
        detail: `"${element.name}" does not look for records of this kind. Change its search sequence, or enter the record for a combination it searches.`,
      });
    }
    if (data.siteId && !deliveringSiteIds.includes(data.siteId)) {
      throw new BadRequestException({
        label: 'Not A Delivering Site',
        detail: 'Pick one of the sites that deliver for this sales organization.',
        errors: [{ field: 'siteId', message: 'Not a delivering site of this sales organization' }],
      });
    }

    const key: RecordKey = {
      catalogId: catalog.id,
      priceElementId: element.id,
      partyId: data.partyId ?? null,
      siteId: data.siteId ?? null,
      priceListId: data.priceListId ?? null,
      offeringVariantId: data.offeringVariantId ?? null,
      categoryId: data.categoryId ?? null,
    };
    if (!(await this.repository.keyRefsExist(key))) {
      throw new NotFoundException('The customer, price list, item or category of this record no longer exists.');
    }

    const value = CatalogPriceRecordsDomainService.valueOf(element, catalog.currencyCode, data.amount, data.percent);
    const validTo = data.validTo ?? null;
    CatalogPriceRecordsDomainService.assertPeriod(data.validFrom, validTo);
    await this.assertNoOverlap(key, data.validFrom, validTo);

    const entity = await this.repository.create({
      salesOrganizationId: catalog.salesOrganizationId,
      ...key,
      ...value,
      validFrom: data.validFrom,
      validTo,
    });

    this.logger.log(`Created price record ${entity.id} for ${element.name} in catalog ${catalog.id}`);
    return { success: true, message: `${element.name} record added.`, data: { id: entity.id } };
  }

  // Changes a record's value and period; what it is for is fixed
  async update(id: string, data: Omit<UpdateCatalogPriceRecordDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireRecord(id);
    const catalog = await this.catalogs.requireCatalog(existing.catalogId);
    const element = await this.requireRecordElement(existing.priceElementId, catalog.pricingSchemeId);

    const value = CatalogPriceRecordsDomainService.valueOf(element, catalog.currencyCode, data.amount, data.percent);
    const validTo = data.validTo ?? null;
    CatalogPriceRecordsDomainService.assertPeriod(data.validFrom, validTo);
    await this.assertNoOverlap(existing, data.validFrom, validTo, id);

    await this.repository.update(id, { ...value, validFrom: data.validFrom, validTo });
    this.logger.log(`Updated price record ${id}`);
    return { success: true, message: `${element.name} record updated.` };
  }

  async findById(id: string): Promise<CatalogPriceRecordDto> {
    return CatalogPriceRecordDto.from(await this.requireRecord(id));
  }

  // Returns one page of a catalog's price records for the data table
  async findForTable(
    catalogId: string,
    state: TableState,
  ): Promise<{ result: CatalogPriceRecordDto[]; count: number }> {
    await this.catalogs.requireCatalog(catalogId);
    const filterWhere = FilterProcessor.buildWhere(state.filters, CatalogPriceRecordsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, CatalogPriceRecordsDomainService.FIELD_MAP);
    const orderBy = FilterProcessor.buildOrderBy(state.sort, CatalogPriceRecordsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where: and(eq(catalogPriceRecords.catalogId, catalogId), filterWhere, searchWhere),
      orderBy: orderBy.length > 0 ? orderBy : this.repository.defaultOrder(),
      limit,
      offset,
    });
    return { result: result.map((row) => CatalogPriceRecordDto.from(row)), count };
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.requireRecord(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted price record ${id}`);
    return { success: true, message: `${existing.priceElementName} record deleted.` };
  }

  private async requireRecord(id: string): Promise<CatalogPriceRecordRow> {
    const existing = await this.repository.findDetailById(id);
    if (!existing) throw new NotFoundException('Price record not found.');
    return existing;
  }

  // A record belongs to an active element read from records, on a step of the catalog's pricing scheme
  private async requireRecordElement(priceElementId: string, pricingSchemeId: string): Promise<RecordElementRef> {
    const element = await this.repository.findElementOnScheme(priceElementId, pricingSchemeId);
    if (!element) {
      throw new BadRequestException({
        label: 'Not On The Pricing Scheme',
        detail: "Pick a price element that is a step of this catalog's pricing scheme.",
        errors: [{ field: 'priceElementId', message: "Not on this catalog's pricing scheme" }],
      });
    }
    if (!element.isActive || element.source !== PriceElementSourceValues.RECORD) {
      throw new BadRequestException({
        label: 'No Records For This Element',
        detail: `"${element.name}" is inactive or takes its value from the MRP or the cost, so it has no records.`,
        errors: [{ field: 'priceElementId', message: 'This element has no records' }],
      });
    }
    return element;
  }

  private async assertNoOverlap(key: RecordKey, validFrom: string, validTo: string | null, excludeId?: string) {
    if (await this.repository.overlaps(key, validFrom, validTo, excludeId)) {
      throw new ConflictException({
        label: 'Overlapping Record',
        detail: 'Another record for the same element, customer and item is valid in this period. End that one first.',
        errors: [{ field: 'validFrom', message: 'Overlaps another record' }],
      });
    }
  }

  private static assertPeriod(validFrom: string, validTo: string | null): void {
    if (validTo !== null && validTo < validFrom) {
      throw new BadRequestException({
        label: 'Invalid Period',
        detail: 'A record cannot end before it starts.',
        errors: [{ field: 'validTo', message: 'Must be on or after the start date' }],
      });
    }
  }

  // A percent element takes a percent, an amount element an amount in the catalog's currency
  private static valueOf(
    element: RecordElementRef,
    catalogCurrencyCode: string,
    amount: CurrencyAmountDto | undefined,
    percent: number | undefined,
  ): RecordValue {
    if (element.calculation === PriceCalculationValues.PERCENT) {
      if (percent === undefined || amount) {
        throw new BadRequestException({
          label: 'Percent Required',
          detail: `"${element.name}" is a percent.`,
          errors: [{ field: 'percent', message: 'Percent is required' }],
        });
      }
      return { amount: null, currencyCode: null, percent };
    }
    if (!amount || percent !== undefined) {
      throw new BadRequestException({
        label: 'Amount Required',
        detail: `"${element.name}" is an amount per unit.`,
        errors: [{ field: 'amount', message: 'Amount is required' }],
      });
    }
    if (amount.currency !== catalogCurrencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `This catalog is priced in ${catalogCurrencyCode}.`,
        errors: [{ field: 'amount', message: `Must be in ${catalogCurrencyCode}` }],
      });
    }
    return {
      amount: majorToMinor(amount.value, amount.currency, 'amount'),
      currencyCode: amount.currency,
      percent: null,
    };
  }

  private static whoOf(data: { partyId?: string; siteId?: string; priceListId?: string }): PriceSearchWho {
    const named = [data.partyId, data.siteId, data.priceListId].filter(Boolean).length;
    if (named > 1) {
      throw new BadRequestException({
        label: 'One Buyer Level',
        detail: 'A record is for one customer, one site, one price list, or everyone.',
      });
    }
    if (data.partyId) return PriceSearchWhoValues.CUSTOMER;
    if (data.siteId) return PriceSearchWhoValues.SITE;
    if (data.priceListId) return PriceSearchWhoValues.PRICE_LIST;
    return PriceSearchWhoValues.EVERYONE;
  }

  private static whatOf(data: { offeringVariantId?: string; categoryId?: string }): PriceSearchWhat {
    if (data.offeringVariantId && data.categoryId) {
      throw new BadRequestException({
        label: 'One Item Level',
        detail: 'A record is for one item, one category, or everything.',
      });
    }
    if (data.offeringVariantId) return PriceSearchWhatValues.ITEM;
    if (data.categoryId) return PriceSearchWhatValues.CATEGORY;
    return PriceSearchWhatValues.EVERYTHING;
  }
}
