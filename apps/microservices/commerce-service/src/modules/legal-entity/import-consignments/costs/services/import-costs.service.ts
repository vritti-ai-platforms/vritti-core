import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import type { ImportConsignmentCostDto } from '@domain/import-consignments/dto/entity/import-consignment-cost.dto';
import type {
  AddImportCostDto,
  ImportCostFieldsDto,
  UpdateImportCostDto,
} from '@domain/import-consignments/dto/request/import-consignment-cost.dto';
import { ImportConsignmentCostsDomainService } from '@domain/import-consignments/services/import-consignment-costs.service';
import { ImportConsignmentsDomainService } from '@domain/import-consignments/services/import-consignments.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  amountChangeBetween,
  ImportConsignmentActivityActionValues,
  importConsignmentActivitySubject,
} from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';
import {
  ExchangeRateUsageValues,
  type ExchangeRatio,
  exchangeRatioText,
  type ImportConsignment,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';
import { ImportLandingService } from '@/modules/site/import-landing/services/import-landing.service';
import { ImportConsignmentsService } from '../../root/services/import-consignments.service';

@Injectable()
export class ImportCostsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly consignmentsService: ImportConsignmentsDomainService,
    private readonly costsService: ImportConsignmentCostsDomainService,
    private readonly exchangeRatesService: ExchangeRatesDomainService,
    private readonly importsService: ImportConsignmentsService,
    private readonly landingService: ImportLandingService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Adds freight, insurance or customs clearance to a consignment and to the stock already received on it
  async add(dto: AddImportCostDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    const exchangeRate = await this.rateOf(consignment, dto);
    return this.database.runInTransaction(async () => {
      const result = await this.costsService.add(consignment, dto, exchangeRate);
      await this.importsService.followChange(consignment.id);
      const cost = await this.costsService.findOnConsignment(consignment, result.data.id);
      await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
        action: ImportConsignmentActivityActionValues.COST_ADDED,
        params: ImportCostsService.activityOf(cost),
      });
      return { success: result.success, message: result.message };
    });
  }

  // Changes a cost no invoice settles, on the consignment and the stock already received on it
  async update(dto: UpdateImportCostDto): Promise<SuccessResponseDto> {
    const consignment = await this.consignmentsService.findByIdOrThrow(dto.consignmentId);
    const exchangeRate = await this.rateOf(consignment, dto);
    const before = await this.costsService.findOnConsignment(consignment, dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.costsService.update(consignment, dto, exchangeRate);
      await this.importsService.followChange(consignment.id);
      const after = await this.costsService.findOnConsignment(consignment, dto.id);
      const changes = changesBetween(
        ImportCostsService.fields(before, consignment.currencyCode),
        ImportCostsService.fields(after, consignment.currencyCode),
      );
      const amount = amountChangeBetween(before.amount, after.amount);
      if (changes.length > 0 || amount) {
        await this.activitiesService.record(importConsignmentActivitySubject(consignment.id), {
          action: ImportConsignmentActivityActionValues.COST_CHANGED,
          params: { ...ImportCostsService.activityOf(after), amount },
          changes,
        });
      }
      return result;
    });
  }

  // Returns a consignment's costs
  async findForConsignment(consignmentId: string): Promise<ImportConsignmentCostDto[]> {
    return this.costsService.findForConsignment(await this.consignmentsService.findByIdOrThrow(consignmentId));
  }

  // Takes a cost no invoice settles off a consignment and off the stock already received on it
  async remove(consignmentId: string, id: string): Promise<SuccessResponseDto> {
    const cost = await this.costsService.findRemovableOrThrow(consignmentId, id);
    const consignment = await this.consignmentsService.findByIdOrThrow(consignmentId);
    const removed = await this.costsService.findOnConsignment(consignment, id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(importConsignmentActivitySubject(consignmentId), {
        action: ImportConsignmentActivityActionValues.COST_REMOVED,
        params: ImportCostsService.activityOf(removed),
      });
      await this.landingService.settleCosts([{ consignmentCostId: cost.id, invoicedValue: 0n }]);
      const result = await this.costsService.remove(cost);
      await this.importsService.followChange(consignmentId);
      return result;
    });
  }

  // What a cost's currency is worth in the consignment's: as entered, else the purchasing rate on its arrival date
  private rateOf(
    consignment: Pick<ImportConsignment, 'currencyCode' | 'expectedArrivalDate'>,
    dto: Pick<ImportCostFieldsDto, 'amount' | 'exchangeRate'>,
  ): Promise<ExchangeRatio> {
    if (dto.amount.currency === consignment.currencyCode) return Promise.resolve(UNIT_EXCHANGE_RATIO);
    if (dto.exchangeRate) {
      return Promise.resolve({ fromUnits: dto.exchangeRate.fromUnits, toUnits: dto.exchangeRate.toUnits });
    }
    return this.exchangeRatesService.requireRatio(
      ExchangeRateUsageValues.PURCHASING,
      dto.amount.currency,
      consignment.currencyCode,
      consignment.expectedArrivalDate,
    );
  }

  // Returns what an activity says of a cost: what it is for, who bills it and how much
  private static activityOf(cost: ImportConsignmentCostDto) {
    return {
      category: cost.category,
      biller: { id: cost.payeeSupplierId, name: cost.payeeSupplierName },
      amount: cost.amount,
    };
  }

  // Returns the fields of a cost an update may change besides its amount, as they stand
  private static fields(cost: ImportConsignmentCostDto, currencyCode: string) {
    return {
      biller: { id: cost.payeeSupplierId, name: cost.payeeSupplierName },
      description: cost.description,
      exchangeRate:
        cost.amount.currency === currencyCode
          ? null
          : exchangeRatioText(cost.exchangeRate, cost.amount.currency, currencyCode),
      distribution: cost.distribution,
      inCustomsValue: cost.inCustomsValue,
    };
  }
}
