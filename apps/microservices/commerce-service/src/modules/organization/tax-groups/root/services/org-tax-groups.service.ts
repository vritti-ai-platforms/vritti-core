import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxGroupDto } from '@domain/tax-groups/dto/entity/tax-group.dto';
import type { TaxGroupCountsDto } from '@domain/tax-groups/dto/entity/tax-group-counts.dto';
import type { CreateTaxGroupDto } from '@domain/tax-groups/dto/request/create-tax-group.dto';
import type { UpdateTaxGroupDto } from '@domain/tax-groups/dto/request/update-tax-group.dto';
import { TaxGroupsDomainService } from '@domain/tax-groups/services/tax-groups.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { TaxGroupActivityActionValues, taxGroupActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgTaxGroupsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly taxGroups: TaxGroupsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a tax group, as the user
  create(dto: CreateTaxGroupDto): Promise<CreateResponseDto<TaxGroupDto>> {
    return this.database.runInTransaction(async () => {
      const result = await this.taxGroups.create(dto);
      const { id, countryCode, code, isActive } = result.data;
      await this.activitiesService.record(taxGroupActivitySubject(id), {
        action: TaxGroupActivityActionValues.CREATED,
        params: { countryCode, code, isActive },
      });
      return result;
    });
  }

  // Updates a tax group's code, name, treatment and legal text, as the user
  async update(id: string, data: Omit<UpdateTaxGroupDto, 'id'>): Promise<SuccessResponseDto> {
    const before = await this.taxGroups.findById(id);
    return this.database.runInTransaction(async () => {
      const result = await this.taxGroups.update(id, data);
      const changes = changesBetween(
        OrgTaxGroupsService.fields(before),
        OrgTaxGroupsService.fields(await this.taxGroups.findById(id)),
      );
      if (changes.length > 0) {
        await this.activitiesService.record(taxGroupActivitySubject(id), {
          action: TaxGroupActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Activates or deactivates a tax group, as the user; switching it to the state it is already in records nothing
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const before = await this.taxGroups.findById(id);
    return this.database.runInTransaction(async () => {
      const result = await this.taxGroups.setActive(id, isActive);
      if (before.isActive !== isActive) {
        await this.activitiesService.record(taxGroupActivitySubject(id), {
          action: isActive ? TaxGroupActivityActionValues.ACTIVATED : TaxGroupActivityActionValues.DEACTIVATED,
          params: {},
        });
      }
      return result;
    });
  }

  // Finds a tax group by ID
  findById(id: string): Promise<TaxGroupDto> {
    return this.taxGroups.findById(id);
  }

  // Returns tax groups for the data table
  findForTable(state: TableState): Promise<{ result: TaxGroupDto[]; count: number }> {
    return this.taxGroups.findForTable(state);
  }

  // Counts a tax group's rates and class mappings, one per tab of its detail page
  findCounts(id: string): Promise<TaxGroupCountsDto> {
    return this.taxGroups.findCounts(id);
  }

  // Deletes a tax group, as the user; the activity is recorded first so it still names the group
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(taxGroupActivitySubject(id), {
        action: TaxGroupActivityActionValues.DELETED,
        params: {},
      });
      return this.taxGroups.delete(id);
    });
  }

  // The fields of a tax group an edit can change, as an activity compares them
  private static fields(taxGroup: TaxGroupDto) {
    return {
      code: taxGroup.code,
      name: taxGroup.name,
      treatment: taxGroup.treatment,
      legalText: taxGroup.legalText,
    };
  }
}
