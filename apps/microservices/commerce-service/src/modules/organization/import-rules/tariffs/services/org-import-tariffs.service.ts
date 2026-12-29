import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { ImportTariffDto } from '@domain/import-rules/dto/entity/import-tariff.dto';
import type { CreateImportTariffDto, UpdateImportTariffDto } from '@domain/import-rules/dto/request/import-tariff.dto';
import { ImportTariffsDomainService } from '@domain/import-rules/services/import-tariffs.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  amountChangeBetween,
  ImportTariffActivityActionValues,
  type ImportTariffActivityRate,
  importTariffActivitySubject,
} from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgImportTariffsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly tariffs: ImportTariffsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Adds what a charge comes to for some goods from a day on, as the user
  create(dto: CreateImportTariffDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.database.runInTransaction(async () => {
      const result = await this.tariffs.create(dto);
      const tariff = await this.tariffs.findById(result.data.id);
      await this.activitiesService.record(importTariffActivitySubject(tariff.id), {
        action: ImportTariffActivityActionValues.CREATED,
        params: {
          charge: { id: tariff.chargeId, name: tariff.chargeName },
          originCountryCode: tariff.originCountryCode,
          rate: OrgImportTariffsService.rate(tariff),
          validFrom: tariff.validFrom,
        },
      });
      return result;
    });
  }

  // Changes a tariff's goods, rate or dates, as the user
  async update(dto: UpdateImportTariffDto): Promise<SuccessResponseDto> {
    const before = await this.tariffs.findById(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.tariffs.update(dto);
      const after = await this.tariffs.findById(dto.id);
      const changes = changesBetween(OrgImportTariffsService.fields(before), OrgImportTariffsService.fields(after));
      const amount = amountChangeBetween(before.amount, after.amount);
      if (changes.length > 0 || amount) {
        await this.activitiesService.record(importTariffActivitySubject(dto.id), {
          action: ImportTariffActivityActionValues.CHANGED,
          params: { charge: { id: after.chargeId, name: after.chargeName }, amount },
          changes,
        });
      }
      return result;
    });
  }

  // Deletes a tariff, as the user
  async delete(id: string): Promise<SuccessResponseDto> {
    const tariff = await this.tariffs.findById(id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(importTariffActivitySubject(id), {
        action: ImportTariffActivityActionValues.DELETED,
        params: {
          charge: { id: tariff.chargeId, name: tariff.chargeName },
          originCountryCode: tariff.originCountryCode,
          rate: OrgImportTariffsService.rate(tariff),
        },
      });
      return this.tariffs.delete(id);
    });
  }

  // Returns what a tariff charges
  private static rate({ percent, amount, uomSymbol }: ImportTariffDto): ImportTariffActivityRate {
    return { percent, amount, unit: uomSymbol };
  }

  // Returns the fields of a tariff an update may change besides its amount, as they stand
  private static fields(tariff: ImportTariffDto) {
    return {
      commodityCode: tariff.commodityCode,
      originCountryCode: tariff.originCountryCode,
      calculation: tariff.calculation,
      percent: tariff.percent,
      unit: tariff.uomSymbol,
      validFrom: tariff.validFrom,
      validTo: tariff.validTo,
    };
  }
}
