import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { ImportChargeDto } from '@domain/import-rules/dto/entity/import-charge.dto';
import type { CreateImportChargeDto, UpdateImportChargeDto } from '@domain/import-rules/dto/request/import-charge.dto';
import { ImportChargesDomainService } from '@domain/import-rules/services/import-charges.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  amountChangeBetween,
  ImportChargeActivityActionValues,
  importChargeActivitySubject,
} from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgImportChargesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly charges: ImportChargesDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Adds a duty, import tax or fee a country charges on imports, as the user
  create(dto: CreateImportChargeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    return this.database.runInTransaction(async () => {
      const result = await this.charges.create(dto);
      await this.activitiesService.record(importChargeActivitySubject(result.data.id), {
        action: ImportChargeActivityActionValues.CREATED,
        params: { countryCode: dto.countryCode },
      });
      return result;
    });
  }

  // Changes how a charge is worked out, as the user
  async update(dto: UpdateImportChargeDto): Promise<SuccessResponseDto> {
    const before = await this.charges.findById(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.charges.update(dto);
      const after = await this.charges.findById(dto.id);
      const changes = changesBetween(OrgImportChargesService.fields(before), OrgImportChargesService.fields(after));
      const minimum = amountChangeBetween(before.minimumAmount, after.minimumAmount);
      const maximum = amountChangeBetween(before.maximumAmount, after.maximumAmount);
      if (changes.length > 0 || minimum || maximum) {
        await this.activitiesService.record(importChargeActivitySubject(dto.id), {
          action: ImportChargeActivityActionValues.CHANGED,
          params: { minimum, maximum },
          changes,
        });
      }
      return result;
    });
  }

  // Deletes a charge with its tariffs, as the user
  async delete(id: string): Promise<SuccessResponseDto> {
    const charge = await this.charges.findById(id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(importChargeActivitySubject(id), {
        action: ImportChargeActivityActionValues.DELETED,
        params: { countryCode: charge.countryCode },
      });
      return this.charges.delete(id);
    });
  }

  // Returns the fields of a charge an update may change besides its limits, as they stand
  private static fields(charge: ImportChargeDto) {
    return {
      name: charge.name,
      kind: charge.kind,
      sequence: charge.sequence,
      onCustomsValue: charge.onCustomsValue,
      baseCharges: charge.baseCharges.length === 0 ? null : charge.baseCharges.map(({ name }) => name).join(', '),
      appliesToAllGoods: charge.appliesToAllGoods,
      isRecoverable: charge.isRecoverable,
      isActive: charge.isActive,
    };
  }
}
