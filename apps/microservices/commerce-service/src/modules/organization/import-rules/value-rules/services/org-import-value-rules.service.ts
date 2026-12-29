import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { ImportValueRuleDto } from '@domain/import-rules/dto/entity/import-value-rule.dto';
import type {
  CreateImportValueRuleDto,
  UpdateImportValueRuleDto,
} from '@domain/import-rules/dto/request/import-value-rule.dto';
import { ImportValueRulesDomainService } from '@domain/import-rules/services/import-value-rules.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { ImportValueRuleActivityActionValues, importValueRuleActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgImportValueRulesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly valueRules: ImportValueRulesDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Sets what a country counts in the value it charges import duty on, as the user
  create(dto: CreateImportValueRuleDto): Promise<CreateResponseDto<{ id: string }>> {
    return this.database.runInTransaction(async () => {
      const result = await this.valueRules.create(dto);
      await this.activitiesService.record(importValueRuleActivitySubject(result.data.id), {
        action: ImportValueRuleActivityActionValues.CREATED,
        params: { includesFreight: dto.includesFreight, includesInsurance: dto.includesInsurance },
      });
      return result;
    });
  }

  // Changes what a country counts in the value it charges import duty on, as the user
  async update(dto: UpdateImportValueRuleDto): Promise<SuccessResponseDto> {
    const before = await this.valueRules.findById(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.valueRules.update(dto);
      const after = await this.valueRules.findById(dto.id);
      const changes = changesBetween(
        OrgImportValueRulesService.fields(before),
        OrgImportValueRulesService.fields(after),
      );
      if (changes.length > 0) {
        await this.activitiesService.record(importValueRuleActivitySubject(dto.id), {
          action: ImportValueRuleActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Deletes a country's rule, as the user
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(importValueRuleActivitySubject(id), {
        action: ImportValueRuleActivityActionValues.DELETED,
        params: {},
      });
      return this.valueRules.delete(id);
    });
  }

  // Returns the fields of a rule an update may change, as they stand
  private static fields(rule: ImportValueRuleDto) {
    return {
      includesFreight: rule.includesFreight,
      includesInsurance: rule.includesInsurance,
      assumedFreightPercent: rule.assumedFreightPercent,
      assumedInsurancePercent: rule.assumedInsurancePercent,
    };
  }
}
