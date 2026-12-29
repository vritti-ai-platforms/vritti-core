import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  BILLED_COST_CATEGORIES,
  type BilledCostCategory,
  type ConsignedImport,
  CostCategoryValues,
  DeliveryCostCalculationValues,
  deliveryCostReceived,
  deliveryCostUnitQuantity,
  type ExchangeRatio,
  type ImportConsignment,
  type ImportLandedCost,
  importRateCurrencies,
  StandardMeasureValues,
  type WorkedImport,
} from '@/db/schema';
import { totalOf } from '../dto/entity/customs-declaration.dto';
import { ImportWorkingsDto } from '../dto/entity/import-workings.dto';
import type { DeclaredLine } from '../repositories/customs-declarations.repository';
import { ImportConsignmentCostsDomainRepository } from '../repositories/import-consignment-costs.repository';
import {
  ImportConsignmentLinesDomainRepository,
  type ImportLineBasis,
  type ImportLineUnit,
} from '../repositories/import-consignment-lines.repository';
import { ImportLandedCostsDomainRepository } from '../repositories/import-landed-costs.repository';
import { ImportRuleSetsDomainRepository } from '../repositories/import-rule-sets.repository';
import { ImportConsignmentCostsDomainService } from './import-consignment-costs.service';

// What a customs declaration settles of how its consignment is worked out
export interface DeclaredBasis {
  onDate: string;
  rates: Record<string, ExchangeRatio>;
  enteredValues: ReadonlyMap<string, bigint>;
}

// What each line of a consignment bears of its duty, null while it is not known
export type LineDuty = ReadonlyMap<string, bigint | null>;

@Injectable()
export class ImportWorkingsDomainService {
  constructor(
    private readonly linesRepository: ImportConsignmentLinesDomainRepository,
    private readonly costsRepository: ImportConsignmentCostsDomainRepository,
    private readonly rulesRepository: ImportRuleSetsDomainRepository,
    private readonly landedRepository: ImportLandedCostsDomainRepository,
  ) {}

  // Gathers what a consignment is worked out from: its goods and costs, its country's rules and what its declaration
  // settles, else the day it is expected
  async findConsigned(consignment: ImportConsignment, declared: DeclaredBasis | null): Promise<ConsignedImport> {
    const [lines, costs, rules] = await Promise.all([
      this.linesRepository.findBasis(consignment.id),
      this.costsRepository.findRows(consignment.id),
      this.rulesRepository.findOfCountry(consignment.countryCode),
    ]);
    const uomIds = [...new Set(rules.tariffs.flatMap((tariff) => (tariff.uomId === null ? [] : [tariff.uomId])))];
    const units = await this.linesRepository.findUnits(consignment.id, uomIds);
    return {
      countryCode: consignment.countryCode,
      currencyCode: consignment.currencyCode,
      deliveryTerms: consignment.deliveryTerms,
      onDate: declared ? declared.onDate : consignment.expectedArrivalDate,
      lines: lines.map((line) => ({
        id: line.id,
        itemName: line.itemName,
        commodityCode: line.commodityCode,
        originCountryCode: line.originCountryCode,
        quantity: line.quantity,
        price: this.partOfOrderLine(line.totalPrice, line),
        currencyCode: line.currencyCode,
        orderFreight: line.agreedFreight === null ? null : this.partOfOrderLine(BigInt(line.agreedFreight), line),
        orderInsurance: line.agreedInsurance === null ? null : this.partOfOrderLine(BigInt(line.agreedInsurance), line),
      })),
      costs: costs.map((cost) => ({
        id: cost.id,
        category: cost.category,
        value: ImportConsignmentCostsDomainService.valueOf(cost, consignment.currencyCode),
        distribution: cost.distribution,
        inCustomsValue: cost.inCustomsValue,
      })),
      rules,
      rates: declared ? declared.rates : {},
      unitQuantity: (lineId, uomId) => this.unitQuantityOf(lines, units, lineId, uomId),
      enteredValues: declared ? declared.enteredValues : new Map(),
    };
  }

  // The currencies a consignment still needs a rate from
  missingRates(consigned: ConsignedImport): string[] {
    return importRateCurrencies(consigned).filter((currencyCode) => !consigned.rates[currencyCode]);
  }

  // What each line bears of the duty: as customs assessed it, else as worked out, leaving out what comes back
  dutyOf(consigned: ConsignedImport, worked: WorkedImport, assessed: DeclaredLine[] | null): LineDuty {
    if (assessed) {
      return new Map(
        assessed.map((line) => [
          line.consignmentLineId,
          totalOf(line.charges.filter((charge) => !charge.isRecoverable).map((charge) => charge.assessedAmount)),
        ]),
      );
    }
    const recoverable = new Set(consigned.rules.charges.filter((charge) => charge.isRecoverable).map(({ id }) => id));
    const hasRules = consigned.rules.valueRule !== null && consigned.rules.charges.length > 0;
    return new Map(
      consigned.lines.map((line) => [
        line.id,
        hasRules
          ? totalOf(
              worked.charges
                .filter((share) => share.lineId === line.id && !recoverable.has(share.chargeId))
                .map((share) => share.value),
            )
          : null,
      ]),
    );
  }

  // Shows how a consignment works out line by line, with what stock already took and what is still missing
  async describe(
    consigned: ConsignedImport,
    worked: WorkedImport,
    assessed: DeclaredLine[] | null,
    consignmentId: string,
  ): Promise<ImportWorkingsDto> {
    const { currencyCode } = consigned;
    const amount = (value: bigint | null) => (value === null ? null : CurrencyAmountDto.from(value, currencyCode));
    const landed = await this.landedRepository.findByConsignment(consignmentId);
    const landedOf = (rows: ImportLandedCost[]) => rows.reduce((total, row) => total + row.stockValue, 0n);
    const duty = this.dutyOf(consigned, worked, assessed);
    const charges = assessed ? this.assessedCharges(assessed) : this.workedCharges(consigned, worked);
    const lines = consigned.lines.map((line, index) => {
      const value = worked.lines[index];
      const declared = assessed?.find((each) => each.consignmentLineId === line.id);
      return {
        lineId: line.id,
        itemName: line.itemName,
        goods: value.goods,
        freight: value.freight,
        insurance: value.insurance,
        customsValue: declared ? declared.customsValue : value.customsValue,
        duty: duty.get(line.id) ?? null,
        recoverableTax: totalOf(
          charges.filter((charge) => charge.isRecoverable && charge.lineId === line.id).map((charge) => charge.value),
        ),
        costs: totalOf(worked.costShares.filter((share) => share.lineId === line.id).map((share) => share.value)),
        landed: landedOf(landed.filter((row) => row.consignmentLineId === line.id)),
      };
    });
    const byCode = [...new Map(charges.map((charge) => [charge.code, charge])).values()];

    const dto = new ImportWorkingsDto();
    dto.isAssessed = assessed !== null;
    dto.onDate = consigned.onDate;
    dto.currencyCode = currencyCode;
    dto.rates = consigned.rates;
    dto.missingRates = this.missingRates(consigned);
    dto.customsValue = amount(totalOf(lines.map((line) => line.customsValue)));
    dto.duty = amount(totalOf(lines.map((line) => line.duty)));
    dto.recoverableTax = amount(charges.length === 0 ? null : totalOf(lines.map((line) => line.recoverableTax)));
    dto.costs = amount(totalOf(lines.map((line) => line.costs)));
    dto.landed = CurrencyAmountDto.from(landedOf(landed), currencyCode);
    dto.charges = byCode.map((charge) => ({
      code: charge.code,
      name: charge.name,
      kind: charge.kind,
      isRecoverable: charge.isRecoverable,
      amount: amount(totalOf(charges.filter((each) => each.code === charge.code).map((each) => each.value))),
    }));
    dto.lines = lines.map((line) => ({
      lineId: line.lineId,
      inventoryItemName: line.itemName,
      goodsValue: amount(line.goods),
      freight: amount(line.freight),
      insurance: amount(line.insurance),
      customsValue: amount(line.customsValue),
      duty: amount(line.duty),
      recoverableTax: amount(charges.length === 0 ? null : line.recoverableTax),
      costs: amount(line.costs),
      landed: CurrencyAmountDto.from(line.landed, currencyCode),
    }));
    dto.issues = assessed ? [] : worked.issues;
    return dto;
  }

  // Lists what customs assessed of every charge on every line
  private assessedCharges(assessed: DeclaredLine[]) {
    return assessed.flatMap((line) =>
      line.charges.map(({ code, name, kind, isRecoverable, assessedAmount }) => ({
        lineId: line.consignmentLineId,
        code,
        name,
        kind,
        isRecoverable,
        value: assessedAmount,
      })),
    );
  }

  // Lists what every charge works out to on every line
  private workedCharges(consigned: ConsignedImport, worked: WorkedImport) {
    return consigned.rules.charges.flatMap(({ id, code, name, kind, isRecoverable }) =>
      worked.charges
        .filter((share) => share.chargeId === id)
        .map((share) => ({ lineId: share.lineId, code, name, kind, isRecoverable, value: share.value })),
    );
  }

  // What of an amount of a whole order line falls on what the consignment carries of it, its free goods included
  private partOfOrderLine(
    amount: bigint,
    line: Pick<ImportLineBasis, 'quantity' | 'orderedQuantity' | 'freeQuantity'>,
  ): bigint {
    return deliveryCostReceived(amount, new Decimal(line.orderedQuantity).plus(line.freeQuantity), 0, line.quantity);
  }

  // How many of a tariff's unit a line's goods come to: counted in it, else weighed net or measured in it
  private unitQuantityOf(
    lines: ImportLineBasis[],
    units: ImportLineUnit[],
    lineId: string,
    uomId: string,
  ): Decimal | null {
    const line = lines.find((each) => each.id === lineId);
    const unit = units.find((each) => each.lineId === lineId && each.uomId === uomId);
    if (!line || !unit) return null;
    const figures = {
      weight: null,
      netWeight: line.netWeight,
      volume: line.volume,
      packWeight: null,
      packVolume: null,
      stockUnitsPerPack: null,
    };
    const counted = deliveryCostUnitQuantity(DeliveryCostCalculationValues.PER_QUANTITY, line.quantity, unit, figures);
    if (counted !== null) return counted;
    const calculation =
      unit.measure === StandardMeasureValues.WEIGHT
        ? DeliveryCostCalculationValues.PER_NET_WEIGHT
        : DeliveryCostCalculationValues.PER_VOLUME;
    return deliveryCostUnitQuantity(calculation, line.quantity, unit, figures);
  }

  // What a consignment bears itself instead of the orders of its goods: customs always, freight and insurance once it
  // has a cost of its own for them
  static borneBy(consigned: Pick<ConsignedImport, 'costs'>): BilledCostCategory[] {
    return BILLED_COST_CATEGORIES.filter(
      (category) =>
        category === CostCategoryValues.CUSTOMS || consigned.costs.some((cost) => cost.category === category),
    );
  }
}
