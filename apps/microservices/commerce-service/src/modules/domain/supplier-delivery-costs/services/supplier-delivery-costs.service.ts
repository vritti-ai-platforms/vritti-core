import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import Decimal from '@vritti/api-sdk/decimal';
import { desc } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { format, parseISO, subDays } from 'date-fns';
import {
  type BilledCostCategory,
  deliveryCostBillerError,
  deliveryCostNeedsRate,
  deliveryCostRateAt,
  deliveryCostRuleIn,
  deliveryCostSharesIn,
  deliveryCostUnitError,
  deliveryCostUnitQuantity,
  type ExchangeRatio,
  isPerUnitDeliveryCost,
  overDecimals,
  type StoredDeliveryCostRule,
  type StoredDeliveryCostScale,
  type SupplierDeliveryCost,
  storedDeliveryCostRule,
  storedDeliveryCostScales,
  supplierDeliveryCosts,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';
import { SupplierDeliveryCostDto } from '../dto/entity/supplier-delivery-cost.dto';
import { SupplierPickerDeliveryCostDto } from '../dto/entity/supplier-picker-delivery-cost.dto';
import type { AddSupplierDeliveryCostDto } from '../dto/request/add-supplier-delivery-cost.dto';
import type { DeliveryCostRuleDto } from '../dto/request/delivery-cost-rule.dto';
import type { UpdateSupplierDeliveryCostDto } from '../dto/request/update-supplier-delivery-cost.dto';
import {
  type DeliveryCostKey,
  type ItemDeliveryCostTerm,
  SupplierDeliveryCostsDomainRepository,
} from '../repositories/supplier-delivery-costs.repository';

// A term that applies with what its currency is worth in the price's
type RatedTerm = { term: ItemDeliveryCostTerm; ratio: ExchangeRatio };

@Injectable()
export class SupplierDeliveryCostsDomainService {
  private readonly logger = new Logger(SupplierDeliveryCostsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    category: { column: supplierDeliveryCosts.category, type: 'string' },
    calculation: { column: supplierDeliveryCosts.calculation, type: 'string' },
    validFrom: { column: supplierDeliveryCosts.validFrom, type: 'string' },
    validTo: { column: supplierDeliveryCosts.validTo, type: 'string' },
  };

  constructor(private readonly repository: SupplierDeliveryCostsDomainRepository) {}

  // Adds a delivery cost a purchasing organization agreed with a supplier — for everything it orders from it, or for
  // one of its items — from a day on; the same cost already running ends the day before, in the caller's transaction
  async create(dto: AddSupplierDeliveryCostDto, purchasingOrgId: string): Promise<CreateResponseDto<{ id: string }>> {
    const supplierItemId = dto.supplierItemId ?? null;
    const validTo = dto.validTo ?? null;
    if (!(await this.repository.ordersFrom(dto.supplierId, purchasingOrgId))) {
      throw new NotFoundException('This purchasing organization does not order from the supplier.');
    }
    if (supplierItemId && !(await this.repository.isItemOfSupplier(supplierItemId, dto.supplierId))) {
      throw new BadRequestException({
        label: "Not This Supplier's Item",
        detail: 'Pick one of the items this supplier sells.',
        errors: [{ field: 'supplierItemId', message: 'Not an item of this supplier' }],
      });
    }
    this.assertEndsAfterStart(dto.validFrom, validTo);
    const { rule, scales } = await this.storedRule(dto, dto.currencyCode, supplierItemId !== null);
    const key: DeliveryCostKey = {
      purchasingOrgId,
      supplierId: dto.supplierId,
      supplierItemId,
      category: dto.category,
      calculation: dto.calculation,
      currencyCode: dto.currencyCode,
    };
    const payeeSupplierId = await this.payeeOf(dto, dto.supplierId, dto.category, null);
    await this.makeRoom(key, dto.validFrom, validTo);

    const created = await this.repository.create({
      purchasingOrganizationId: purchasingOrgId,
      supplierId: dto.supplierId,
      supplierItemId,
      category: dto.category,
      currencyCode: dto.currencyCode,
      ...rule,
      payeeSupplierId,
      validFrom: dto.validFrom,
      validTo,
    });
    await this.replaceScales(created, scales);
    this.logger.log(`Added delivery cost ${created.id} for supplier ${dto.supplierId}`);
    return { success: true, message: 'Delivery cost added.', data: { id: created.id } };
  }

  // Changes how a delivery cost is charged, who is paid, its breaks and when it ends, in the caller's transaction
  async update(dto: UpdateSupplierDeliveryCostDto): Promise<SuccessResponseDto> {
    const existing = await this.findByIdOrThrow(dto.id);
    if (dto.calculation !== existing.calculation) {
      throw new BadRequestException({
        label: 'Cannot Change How It Is Charged',
        detail: 'End this delivery cost and add another to charge it another way.',
        errors: [{ field: 'calculation', message: 'Cannot be changed' }],
      });
    }
    const validTo = dto.validTo === undefined ? existing.validTo : dto.validTo;
    this.assertEndsAfterStart(existing.validFrom, validTo);
    const { rule, scales } = await this.storedRule(dto, existing.currencyCode, existing.supplierItemId !== null);
    await this.assertNoOverlap(
      SupplierDeliveryCostsDomainService.keyOf(existing),
      existing.validFrom,
      validTo,
      existing.id,
    );

    await this.repository.update(existing.id, {
      ...rule,
      payeeSupplierId: await this.payeeOf(dto, existing.supplierId, existing.category, existing.payeeSupplierId),
      validTo,
    });
    await this.replaceScales(existing, scales);
    this.logger.log(`Updated delivery cost ${existing.id}`);
    return { success: true, message: 'Delivery cost updated.' };
  }

  // One page of a supplier's delivery costs in a purchasing organization, newest first
  async findForTable(
    supplierId: string,
    purchasingOrgId: string,
    state: TableState,
    today: string,
  ): Promise<{ result: SupplierDeliveryCostDto[]; count: number }> {
    const fieldMap = SupplierDeliveryCostsDomainService.FIELD_MAP;
    const { limit = 20, offset = 0 } = state.pagination;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, fieldMap);
    const { result, count } = await this.repository.findForTable(supplierId, purchasingOrgId, today, {
      where: FilterProcessor.buildWhere(state.filters, fieldMap),
      orderBy:
        orderBy.length > 0 ? orderBy : [desc(supplierDeliveryCosts.validFrom), desc(supplierDeliveryCosts.createdAt)],
      limit,
      offset,
    });
    return { result: result.map((row) => SupplierDeliveryCostDto.from(row)), count };
  }

  // What each supplier's delivery costs add to an item ordered at a price in a quantity of a unit, on a day in a
  // purchasing organization. A cost for the item stands in for the same cost agreed for everything, and only costs in
  // the price's currency count, as on an order
  async findForPicker(
    filter: { purchasingOrgId: string; inventoryItemId: string; uomId: string; onDate: string; quantity: number },
    prices: Map<string, { unitPrice: bigint; currencyCode: string }>,
    ratioOf: (from: string, to: string) => Promise<ExchangeRatio | null>,
  ): Promise<Map<string, SupplierPickerDeliveryCostDto>> {
    const terms = await this.repository.findTermsForItem({ ...filter, supplierIds: [...prices.keys()] });
    const costs = new Map<string, SupplierPickerDeliveryCostDto>();
    for (const [supplierId, supplierTerms] of Object.entries(_.groupBy(terms, 'supplierId'))) {
      const price = prices.get(supplierId);
      if (!price) continue;
      const applying: RatedTerm[] = [];
      const unrated: string[] = [];
      for (const term of this.applyingTerms(supplierTerms, price.currencyCode)) {
        const ratio = deliveryCostNeedsRate(term, term.currencyCode, price.currencyCode)
          ? await ratioOf(term.currencyCode, price.currencyCode)
          : UNIT_EXCHANGE_RATIO;
        if (ratio) applying.push({ term, ratio });
        else unrated.push(term.currencyCode);
      }
      if (applying.length === 0 && unrated.length === 0) continue;
      costs.set(supplierId, this.pickerCost(applying, price, filter.quantity, _.uniq(unrated).sort()));
    }
    return costs;
  }

  // Deletes a delivery cost; orders that copied it keep their copy
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.findByIdOrThrow(id);
    await this.repository.delete(existing.id);
    this.logger.log(`Deleted delivery cost ${existing.id}`);
    return { success: true, message: 'Delivery cost deleted.' };
  }

  private static keyOf(cost: SupplierDeliveryCost): DeliveryCostKey {
    return {
      purchasingOrgId: cost.purchasingOrganizationId,
      supplierId: cost.supplierId,
      supplierItemId: cost.supplierItemId,
      category: cost.category,
      calculation: cost.calculation,
      currencyCode: cost.currencyCode,
    };
  }

  // Of the costs that could apply to an item, one per kind: the item's own where it has one, else the supplier's; and
  // of those, the one agreed in the price's currency, else in the currency the supplier is usually ordered from in,
  // else the first by currency — as an order takes them
  private applyingTerms(terms: ItemDeliveryCostTerm[], currencyCode: string): ItemDeliveryCostTerm[] {
    const preference = (term: ItemDeliveryCostTerm) =>
      term.currencyCode === currencyCode ? 0 : term.currencyCode === term.supplierCurrencyCode ? 1 : 2;
    return Object.values(_.groupBy(terms, (term) => `${term.category}|${term.calculation}`)).map((ofKind) => {
      const ofItem = ofKind.filter((term) => term.supplierItemId !== null);
      return _.sortBy(ofItem.length > 0 ? ofItem : ofKind, [preference, 'currencyCode'])[0];
    });
  }

  // Works out what the applying costs add to a line of the quantity at the price
  private pickerCost(
    terms: RatedTerm[],
    price: { unitPrice: bigint; currencyCode: string },
    quantity: number,
    unratedCurrencyCodes: string[],
  ): SupplierPickerDeliveryCostDto {
    const lineValue = BigInt(
      new Decimal(price.unitPrice.toString()).times(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
    );
    let lineCost = 0n;
    let wholeOrderCost = 0n;
    let hasUncountedCost = false;
    for (const { term, ratio } of terms) {
      if (term.wholeOrder) {
        const charged = deliveryCostRuleIn(term, term.currencyCode, price.currencyCode, ratio);
        wholeOrderCost += BigInt(deliveryCostRateAt(charged, lineValue.toString()).toFixed(0));
        continue;
      }
      const unitQuantity =
        term.stockUnitsPerLineUnit === null || term.costUnit === null
          ? null
          : deliveryCostUnitQuantity(
              term.calculation,
              new Decimal(quantity).times(term.stockUnitsPerLineUnit),
              term.costUnit,
              term.figures,
            );
      if (isPerUnitDeliveryCost(term.calculation) && unitQuantity === null) hasUncountedCost = true;
      const [share] = deliveryCostSharesIn(
        term,
        [{ id: term.id, value: lineValue, quantity, unitQuantity }],
        term.currencyCode,
        price.currencyCode,
        ratio,
      );
      lineCost += share.value;
    }
    const unitCost = BigInt(
      new Decimal(lineCost.toString()).dividedBy(quantity).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0),
    );
    const dto = new SupplierPickerDeliveryCostDto();
    dto.lineCost = CurrencyAmountDto.from(lineCost, price.currencyCode);
    dto.unitCost = CurrencyAmountDto.from(unitCost, price.currencyCode);
    dto.landedUnitPrice = CurrencyAmountDto.from(price.unitPrice + unitCost, price.currencyCode);
    dto.wholeOrderCost = wholeOrderCost > 0n ? CurrencyAmountDto.from(wholeOrderCost, price.currencyCode) : null;
    dto.hasUncountedCost = hasUncountedCost;
    dto.unratedCurrencyCodes = unratedCurrencyCodes;
    return dto;
  }

  private async findByIdOrThrow(id: string): Promise<SupplierDeliveryCost> {
    const cost = await this.repository.findById(id);
    if (!cost) throw new NotFoundException('Delivery cost not found.');
    return cost;
  }

  // Checks what was entered against how the cost is charged and returns what it stores
  private async storedRule(
    dto: DeliveryCostRuleDto,
    currencyCode: string,
    forOneItem: boolean,
  ): Promise<{ rule: StoredDeliveryCostRule; scales: StoredDeliveryCostScale[] }> {
    const { rule, errors } = storedDeliveryCostRule(dto, currencyCode, forOneItem);
    const stored = storedDeliveryCostScales(dto.scales ?? [], dto.calculation, currencyCode);
    errors.push(...stored.errors);
    if (rule.uomId) {
      const unit = await this.repository.findCostUnit(rule.uomId);
      const unitError = deliveryCostUnitError(rule.calculation, unit);
      if (unitError) errors.push({ field: 'uomId', message: unitError });
      const starts = _.map(dto.scales, (scale, index) => ({
        field: `scales.${index}.fromQuantity`,
        quantity: scale.fromQuantity,
      }));
      if (unit) errors.push(...overDecimals(starts, unit));
    }
    if (errors.length > 0) {
      throw new BadRequestException({
        label: 'Check the Delivery Cost',
        detail: 'Some of what was entered does not fit how this delivery cost is charged.',
        errors,
      });
    }
    return { rule, scales: stored.scales };
  }

  private async replaceScales(
    cost: Pick<SupplierDeliveryCost, 'id' | 'purchasingOrganizationId'>,
    scales: StoredDeliveryCostScale[],
  ): Promise<void> {
    await this.repository.replaceScales(
      cost.id,
      scales.map((scale) => ({ ...scale, purchasingOrganizationId: cost.purchasingOrganizationId })),
    );
  }

  // Someone else is paid only when named and not the supplier itself
  private async payeeOf(
    dto: Pick<DeliveryCostRuleDto, 'payeeSupplierId'>,
    supplierId: string,
    category: BilledCostCategory,
    current: string | null,
  ): Promise<string | null> {
    if (!dto.payeeSupplierId || dto.payeeSupplierId === supplierId) return null;
    if (dto.payeeSupplierId !== current && !(await this.repository.isBiller(dto.payeeSupplierId, category))) {
      throw new BadRequestException(deliveryCostBillerError(category));
    }
    return dto.payeeSupplierId;
  }

  // Ends the same cost that started earlier and still runs the day before the new one starts; one starting on or
  // after it is in the way
  private async makeRoom(key: DeliveryCostKey, validFrom: string, validTo: string | null): Promise<void> {
    for (const other of await this.repository.findOverlapping(key, validFrom, validTo)) {
      if (other.validFrom >= validFrom) this.rejectOverlap(other);
      await this.repository.endOn(other.id, format(subDays(parseISO(validFrom), 1), 'yyyy-MM-dd'));
    }
  }

  private async assertNoOverlap(
    key: DeliveryCostKey,
    validFrom: string,
    validTo: string | null,
    exceptId: string,
  ): Promise<void> {
    const [other] = await this.repository.findOverlapping(key, validFrom, validTo, exceptId);
    if (other) this.rejectOverlap(other);
  }

  private rejectOverlap(other: Pick<SupplierDeliveryCost, 'validFrom'>): never {
    throw new ConflictException({
      label: 'Dates Overlap',
      detail: `The same delivery cost already starts on ${other.validFrom}. End this one before that day, or change that one.`,
      errors: [{ field: 'validTo', message: `Must end before ${other.validFrom}` }],
    });
  }

  private assertEndsAfterStart(validFrom: string, validTo: string | null): void {
    if (validTo === null || validTo >= validFrom) return;
    throw new BadRequestException({
      label: 'Ends Before It Starts',
      detail: 'The last day must be on or after the first day.',
      errors: [{ field: 'validTo', message: 'Must be on or after the first day' }],
    });
  }
}
