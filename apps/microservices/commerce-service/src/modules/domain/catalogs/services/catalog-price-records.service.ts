import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { and, eq } from '@vritti/api-sdk/drizzle-orm';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ValidationException,
} from '@vritti/api-sdk/exceptions';
import { type CurrencyAmountDto, majorToMinor } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  catalogPriceRecords,
  offeringVariants,
  overDecimals,
  PriceCalculationValues,
  PriceElementSourceValues,
  type PriceKeyField,
  PriceKeyFieldValues,
  PriceScaleBasisValues,
  type PriceScaleType,
  priceElements,
  StandardMeasureValues,
} from '@/db/schema';
import { CatalogPriceRecordDto, type CatalogPriceRecordRow } from '../dto/entity/catalog-price-record.dto';
import type {
  CreateCatalogPriceRecordDto,
  PriceRecordScaleDto,
  UpdateCatalogPriceRecordDto,
} from '../dto/request/catalog-price-record.dto';
import { LineMeasureValues, measureOfCalculation, measureOfScaleBasis } from '../pricing/price-engine';
import {
  CatalogPriceRecordsDomainRepository,
  type RecordElementRef,
  type RecordKey,
  type RecordScaleInput,
} from '../repositories/catalog-price-records.repository';
import { CatalogPricingDomainService } from './catalog-pricing.service';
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
    private readonly pricing: CatalogPricingDomainService,
  ) {}

  // Adds a price record to a catalog: one value of one price element, for one who-and-what, over a period
  async create(
    data: CreateCatalogPriceRecordDto,
    deliveringSiteIds: string[],
  ): Promise<CreateResponseDto<{ id: string }>> {
    const catalog = await this.catalogs.requireCatalog(data.catalogId);
    const element = await this.requireRecordElement(data.priceElementId, catalog.pricingSchemeId);

    const keyFields = CatalogPriceRecordsDomainService.keyFieldsOf(data);
    const searched = element.priceSearchSequenceId
      ? await this.repository.findSequenceKeys(element.priceSearchSequenceId)
      : [];
    if (!searched.some((fields) => fields.join('+') === keyFields.join('+'))) {
      throw new BadRequestException({
        label: 'Never Looked Up',
        detail: `"${element.name}" does not look for records keyed this way. Change its search sequence, or enter the record for a combination it searches.`,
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
      taxClassId: data.taxClassId ?? null,
    };
    if (!(await this.repository.keyRefsExist(key))) {
      throw new NotFoundException(
        'The customer, price list, item, category or tax class of this record no longer exists.',
      );
    }

    const value = CatalogPriceRecordsDomainService.valueOf(element, catalog.currencyCode, data.amount, data.percent);
    const scales = CatalogPriceRecordsDomainService.scalesOf(element, catalog.currencyCode, data.scales);
    const units = await this.unitsOf(element, data, scales.length > 0, key.offeringVariantId);
    const validTo = data.validTo ?? null;
    CatalogPriceRecordsDomainService.assertPeriod(data.validFrom, validTo);
    await this.assertNoOverlap(key, data.validFrom, validTo);

    const entity = await this.repository.transaction(async () => {
      const created = await this.repository.create({
        salesOrganizationId: catalog.salesOrganizationId,
        ...key,
        keyFields,
        ...value,
        ...units,
        validFrom: data.validFrom,
        validTo,
      });
      await this.repository.replaceScales(created, scales);
      return created;
    });

    this.logger.log(`Created price record ${entity.id} for ${element.name} in catalog ${catalog.id}`);
    return { success: true, message: `${element.name} record added.`, data: { id: entity.id } };
  }

  // Changes a record's value, units, scales and period; what it is for is fixed
  async update(id: string, data: Omit<UpdateCatalogPriceRecordDto, 'id'>): Promise<SuccessResponseDto> {
    const existing = await this.requireRecord(id);
    const catalog = await this.catalogs.requireCatalog(existing.catalogId);
    const element = await this.requireRecordElement(existing.priceElementId, catalog.pricingSchemeId);

    const value = CatalogPriceRecordsDomainService.valueOf(element, catalog.currencyCode, data.amount, data.percent);
    const scales = CatalogPriceRecordsDomainService.scalesOf(element, catalog.currencyCode, data.scales);
    const units = await this.unitsOf(element, data, scales.length > 0, existing.offeringVariantId);
    const validTo = data.validTo ?? null;
    CatalogPriceRecordsDomainService.assertPeriod(data.validFrom, validTo);
    await this.assertNoOverlap(existing, data.validFrom, validTo, id);

    await this.repository.transaction(async () => {
      await this.repository.update(id, { ...value, ...units, validFrom: data.validFrom, validTo });
      await this.repository.replaceScales(existing, scales);
    });
    this.logger.log(`Updated price record ${id}`);
    return { success: true, message: `${element.name} record updated.` };
  }

  async findById(id: string): Promise<CatalogPriceRecordDto> {
    const record = await this.requireRecord(id);
    const catalog = await this.catalogs.requireCatalog(record.catalogId);
    return CatalogPriceRecordDto.from(record, await this.repository.findScales([id]), catalog.currencyCode);
  }

  // Returns one page of a catalog's price records for the data table
  async findForTable(
    catalogId: string,
    state: TableState,
  ): Promise<{ result: CatalogPriceRecordDto[]; count: number }> {
    const catalog = await this.catalogs.requireCatalog(catalogId);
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
    const scales = await this.repository.findScales(result.map((row) => row.id));
    return { result: result.map((row) => CatalogPriceRecordDto.from(row, scales, catalog.currencyCode)), count };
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
        detail: `"${element.name}" is inactive or does not take its value from price records, so it has no records.`,
        errors: [{ field: 'priceElementId', message: 'This element has no records' }],
      });
    }
    return element;
  }

  // The units a record is entered in: an amount per unit, weight or volume is for a quantity of a unit of that kind, a
  // percent and a fixed amount name none; scales by quantity, weight or volume are counted in their own unit. A record
  // for one item is refused in a unit of quantity that item cannot be counted in
  private async unitsOf(
    element: RecordElementRef,
    data: {
      uomId?: string;
      perQuantity?: number;
      scaleUomId?: string;
      scaleType?: PriceScaleType;
      scales: PriceRecordScaleDto[];
    },
    hasScales: boolean,
    offeringVariantId: string | null,
  ): Promise<{
    uomId: string | null;
    perQuantity: string;
    scaleUomId: string | null;
    scaleType: PriceScaleType | null;
  }> {
    const amountPer = measureOfCalculation(element.calculation);
    const scaledBy = measureOfScaleBasis(element.scaleBasis);
    const perUnit = amountPer !== undefined;
    if (!perUnit && (data.uomId || data.perQuantity !== undefined)) {
      throw new BadRequestException({
        label: 'No Unit Here',
        detail: `"${element.name}" is a percent or a fixed amount, so it is not per a unit.`,
        errors: [{ field: 'uomId', message: 'Leave empty for this element' }],
      });
    }
    if (perUnit && !data.uomId) {
      throw new BadRequestException({
        label: 'Unit Required',
        detail: `"${element.name}" is an amount per a unit. Pick the unit the amount is for.`,
        errors: [{ field: 'uomId', message: 'Unit is required' }],
      });
    }
    if (perUnit && data.perQuantity === undefined) {
      throw new BadRequestException({
        label: 'Quantity Required',
        detail: 'Enter how many units the amount is for.',
        errors: [{ field: 'perQuantity', message: 'Quantity is required' }],
      });
    }
    const needsScaleUnit = hasScales && scaledBy !== undefined;
    if (needsScaleUnit !== Boolean(data.scaleUomId)) {
      throw new BadRequestException({
        label: needsScaleUnit ? 'Scale Unit Required' : 'No Scale Unit Here',
        detail: needsScaleUnit
          ? 'Pick the unit the scales are counted in.'
          : 'A scale unit is only for a record with scales by quantity, weight or volume.',
        errors: [{ field: 'scaleUomId', message: needsScaleUnit ? 'Scale unit is required' : 'Leave empty' }],
      });
    }

    // The record names how its scales are read only when it has scales and its element leaves that open
    const ownScaleType = hasScales && element.scaleType === null;
    if (ownScaleType !== (data.scaleType !== undefined)) {
      throw new BadRequestException({
        label: ownScaleType ? 'Scale Type Required' : 'Scale Type Is Set Elsewhere',
        detail: ownScaleType
          ? 'Pick how the scales are read: from a quantity, up to a quantity, or graduated.'
          : hasScales
            ? `"${element.name}" already says how its scales are read.`
            : 'A scale type is only for a record that has scales.',
        errors: [{ field: 'scaleType', message: ownScaleType ? 'Scale type is required' : 'Leave empty' }],
      });
    }

    const named = [data.uomId, data.scaleUomId].flatMap((id) => (id ? [id] : []));
    const units = await this.repository.findUnits(named);
    const counted: string[] = [];
    const entered = [
      { field: 'uomId' as const, id: data.uomId, measure: amountPer },
      { field: 'scaleUomId' as const, id: data.scaleUomId, measure: scaledBy },
    ];
    for (const { field, id, measure } of entered) {
      if (!id || !measure) continue;
      const unit = units.get(id);
      if (!unit) throw new NotFoundException('Unit not found.');
      if (measure === LineMeasureValues.QUANTITY) {
        counted.push(id);
        continue;
      }
      // A weight or a volume is entered in a unit of the organization's weights or volumes
      const needed = measure === LineMeasureValues.VOLUME ? StandardMeasureValues.VOLUME : StandardMeasureValues.WEIGHT;
      if (unit.measure !== needed) {
        const kind = needed === StandardMeasureValues.VOLUME ? 'volume' : 'weight';
        throw new BadRequestException({
          label: `Not A Unit Of ${needed === StandardMeasureValues.VOLUME ? 'Volume' : 'Weight'}`,
          detail: `"${element.name}" is counted by ${kind}, and ${unit.name} is not a unit of ${kind}. Pick a unit of ${kind}.`,
          errors: [{ field, message: `Not a unit of ${kind}` }],
        });
      }
    }

    if (offeringVariantId && counted.length > 0) {
      const variant = await this.repository.findVariantUnit(offeringVariantId);
      if (!variant) throw new NotFoundException('The item of this record no longer exists.');
      const factors = (await this.pricing.unitsPerSalesUnit([variant], counted)).get(variant.offeringVariantId);
      const unusable = counted.find((id) => !factors?.has(id));
      if (unusable) {
        throw new BadRequestException({
          label: 'Unit Not Convertible',
          detail: `"${variant.code}" cannot be counted in ${units.get(unusable)?.name}. Pick its sales unit, a unit of the same group, or a unit its item has a conversion for.`,
          errors: [{ field: unusable === data.uomId ? 'uomId' : 'scaleUomId', message: 'Not a unit of this item' }],
        });
      }
    }

    const scaleUnit = data.scaleUomId ? units.get(data.scaleUomId) : undefined;
    const overlong = scaleUnit
      ? overDecimals(
          data.scales.map((scale, index) => ({
            field: `scales.${index}.scaleQuantity`,
            quantity: scale.scaleQuantity,
          })),
          scaleUnit,
        )
      : [];
    if (overlong.length > 0) throw new ValidationException({ label: 'Too Many Decimals', errors: overlong });

    return {
      uomId: data.uomId ? data.uomId : null,
      perQuantity: new Decimal(data.perQuantity === undefined ? 1 : data.perQuantity).toFixed(3),
      scaleUomId: data.scaleUomId ? data.scaleUomId : null,
      scaleType: data.scaleType === undefined ? null : data.scaleType,
    };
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
    fieldPrefix = '',
  ): RecordValue {
    if (CatalogPriceRecordsDomainService.isPercent(element)) {
      if (percent === undefined || amount) {
        throw new BadRequestException({
          label: 'Percent Required',
          detail: `"${element.name}" is a percent.`,
          errors: [{ field: `${fieldPrefix}percent`, message: 'Percent is required' }],
        });
      }
      return { amount: null, currencyCode: null, percent };
    }
    if (!amount || percent !== undefined) {
      throw new BadRequestException({
        label: 'Amount Required',
        detail: `"${element.name}" is an amount.`,
        errors: [{ field: `${fieldPrefix}amount`, message: 'Amount is required' }],
      });
    }
    if (amount.currency !== catalogCurrencyCode) {
      throw new BadRequestException({
        label: 'Wrong Currency',
        detail: `This catalog is priced in ${catalogCurrencyCode}.`,
        errors: [{ field: `${fieldPrefix}amount`, message: `Must be in ${catalogCurrencyCode}` }],
      });
    }
    return {
      amount: majorToMinor(amount.value, amount.currency, 'amount'),
      currencyCode: amount.currency,
      percent: null,
    };
  }

  // A record's scales: only on a scaled element, each at its own level — a quantity or a value, as the element is scaled
  // — and valued like the record
  private static scalesOf(
    element: RecordElementRef,
    catalogCurrencyCode: string,
    scales: PriceRecordScaleDto[],
  ): RecordScaleInput[] {
    if (scales.length === 0) return [];
    if (element.scaleBasis === PriceScaleBasisValues.NONE) {
      throw new BadRequestException({
        label: 'Not Scaled',
        detail: `"${element.name}" takes no scales. Pick a scale basis for it on the Pricing page first.`,
        errors: [{ field: 'scales', message: 'This element takes no scales' }],
      });
    }
    const byValue = element.scaleBasis === PriceScaleBasisValues.VALUE;
    const seen = new Set<string>();
    return scales.map((scale, index) => {
      const level = CatalogPriceRecordsDomainService.levelOf(scale, byValue, catalogCurrencyCode, index);
      const key = level.scaleQuantity === null ? String(level.scaleValue) : level.scaleQuantity;
      if (seen.has(key)) {
        throw new BadRequestException({
          label: 'Duplicate Scale',
          detail: 'Each scale has its own level.',
          errors: [{ field: `scales.${index}.${byValue ? 'scaleValue' : 'scaleQuantity'}`, message: 'Already used' }],
        });
      }
      seen.add(key);
      const value = CatalogPriceRecordsDomainService.valueOf(
        element,
        catalogCurrencyCode,
        scale.amount,
        scale.percent,
        `scales.${index}.`,
      );
      return { ...level, amount: value.amount, percent: value.percent };
    });
  }

  // Where a scale starts or ends: a value in the catalog's currency for an element scaled by value, a quantity otherwise
  private static levelOf(
    scale: PriceRecordScaleDto,
    byValue: boolean,
    catalogCurrencyCode: string,
    index: number,
  ): { scaleQuantity: string | null; scaleValue: bigint | null } {
    if (byValue) {
      if (!scale.scaleValue || scale.scaleQuantity !== undefined || scale.scaleValue.currency !== catalogCurrencyCode) {
        throw new BadRequestException({
          label: 'Scale Value Required',
          detail: `Enter the value each scale applies at, in ${catalogCurrencyCode}.`,
          errors: [{ field: `scales.${index}.scaleValue`, message: `A value in ${catalogCurrencyCode} is required` }],
        });
      }
      const scaleValue = majorToMinor(scale.scaleValue.value, scale.scaleValue.currency, `scales.${index}.scaleValue`);
      if (scaleValue <= 0n) {
        throw new BadRequestException({
          label: 'Scale Value Required',
          detail: 'A scale value is above zero.',
          errors: [{ field: `scales.${index}.scaleValue`, message: 'Must be above zero' }],
        });
      }
      return { scaleQuantity: null, scaleValue };
    }
    if (scale.scaleQuantity === undefined || scale.scaleValue) {
      throw new BadRequestException({
        label: 'Scale Quantity Required',
        detail: 'Enter the quantity each scale applies at.',
        errors: [{ field: `scales.${index}.scaleQuantity`, message: 'Quantity is required' }],
      });
    }
    return { scaleQuantity: new Decimal(scale.scaleQuantity).toFixed(3), scaleValue: null };
  }

  // Whether an element's records hold a percent: one taken of other steps, or one already inside them
  private static isPercent(element: RecordElementRef): boolean {
    return (
      element.calculation === PriceCalculationValues.PERCENT ||
      element.calculation === PriceCalculationValues.PERCENT_INCLUDED
    );
  }

  // The fields a record is keyed by: the key columns it fills, in the fields' own order
  private static keyFieldsOf(data: {
    partyId?: string;
    siteId?: string;
    priceListId?: string;
    offeringVariantId?: string;
    categoryId?: string;
    taxClassId?: string;
  }): PriceKeyField[] {
    return [
      ...(data.partyId ? [PriceKeyFieldValues.CUSTOMER] : []),
      ...(data.siteId ? [PriceKeyFieldValues.SITE] : []),
      ...(data.priceListId ? [PriceKeyFieldValues.PRICE_LIST] : []),
      ...(data.offeringVariantId ? [PriceKeyFieldValues.ITEM] : []),
      ...(data.categoryId ? [PriceKeyFieldValues.CATEGORY] : []),
      ...(data.taxClassId ? [PriceKeyFieldValues.ITEM_TAX_CLASS] : []),
    ];
  }
}
