import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxClassGroupDto } from '@domain/tax-groups/dto/entity/tax-class-group.dto';
import type { CreateTaxClassGroupDto } from '@domain/tax-groups/dto/request/create-tax-class-group.dto';
import type { UpdateTaxClassGroupDto } from '@domain/tax-groups/dto/request/update-tax-class-group.dto';
import type { UpdateTaxClassGroupOnClassDto } from '@domain/tax-groups/dto/request/update-tax-class-group-on-class.dto';
import { TaxClassGroupsDomainService } from '@domain/tax-groups/services/tax-class-groups.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  TaxClassActivityActionValues,
  type TaxClassActivityMapping,
  taxClassActivitySubject,
} from '@vritti/commerce-activities';
import { type ActivityRef, changesBetween } from '@vritti/platform/activity';

// A class's tax group mappings, written from the class's page or the group's page; each write is recorded on the class
@Injectable()
export class OrgTaxClassGroupsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly mappings: TaxClassGroupsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Maps a class to a tax group, as the user, naming the earlier mapping it cut short if any
  create(dto: CreateTaxClassGroupDto): Promise<CreateResponseDto<TaxClassGroupDto>> {
    return this.database.runInTransaction(async () => {
      const { response, ended } = await this.mappings.create(dto);
      await this.activitiesService.record(taxClassActivitySubject(response.data.taxClassId), {
        action: TaxClassActivityActionValues.GROUP_MAPPED,
        params: {
          mapping: OrgTaxClassGroupsService.mappingOf(response.data),
          endedMapping: ended && OrgTaxClassGroupsService.mappingOf(ended),
        },
      });
      return response;
    });
  }

  // Updates a mapping through its group, as the user
  update(dto: UpdateTaxClassGroupDto): Promise<SuccessResponseDto> {
    return this.recordingUpdate(dto.id, () => this.mappings.update(dto));
  }

  // Updates a mapping through its class, as the user
  updateOnClass(dto: UpdateTaxClassGroupOnClassDto): Promise<SuccessResponseDto> {
    return this.recordingUpdate(dto.id, () => this.mappings.updateOnClass(dto));
  }

  // Returns a group's class mappings for the data table
  findForTable(taxGroupId: string, state: TableState): Promise<{ result: TaxClassGroupDto[]; count: number }> {
    return this.mappings.findForTable(taxGroupId, state);
  }

  // Returns a class's group mappings in the table's context country
  findForClassTable(taxClassId: string, state: TableState): Promise<{ result: TaxClassGroupDto[]; count: number }> {
    return this.mappings.findForClassTable(taxClassId, state);
  }

  // Removes a mapping from its group, as the user
  delete(taxGroupId: string, id: string): Promise<SuccessResponseDto> {
    return this.recordingDelete(id, () => this.mappings.delete(taxGroupId, id));
  }

  // Removes a mapping from its class, as the user
  deleteOnClass(taxClassId: string, id: string): Promise<SuccessResponseDto> {
    return this.recordingDelete(id, () => this.mappings.deleteOnClass(taxClassId, id));
  }

  // Runs an update and records what it changed; a mapping moved to another class leaves the one and joins the other
  private async recordingUpdate(id: string, update: () => Promise<SuccessResponseDto>): Promise<SuccessResponseDto> {
    const before = await this.mappings.findDetailById(id);
    return this.database.runInTransaction(async () => {
      const result = await update();
      const after = await this.mappings.findDetailById(id);
      if (before.taxClassId !== after.taxClassId) {
        await this.activitiesService.record(taxClassActivitySubject(before.taxClassId), {
          action: TaxClassActivityActionValues.GROUP_UNMAPPED,
          params: { mapping: OrgTaxClassGroupsService.mappingOf(before) },
        });
        await this.activitiesService.record(taxClassActivitySubject(after.taxClassId), {
          action: TaxClassActivityActionValues.GROUP_MAPPED,
          params: { mapping: OrgTaxClassGroupsService.mappingOf(after), endedMapping: null },
        });
        return result;
      }
      const changes = changesBetween(OrgTaxClassGroupsService.fields(before), OrgTaxClassGroupsService.fields(after));
      if (changes.length > 0) {
        await this.activitiesService.record(taxClassActivitySubject(after.taxClassId), {
          action: TaxClassActivityActionValues.GROUP_MAPPING_CHANGED,
          params: { group: OrgTaxClassGroupsService.groupRef(after), countryCode: after.countryCode },
          changes,
        });
      }
      return result;
    });
  }

  // Records a mapping's removal, then runs it; a removal the domain refuses rolls the activity back with it
  private async recordingDelete(id: string, remove: () => Promise<SuccessResponseDto>): Promise<SuccessResponseDto> {
    const before = await this.mappings.findDetailById(id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(taxClassActivitySubject(before.taxClassId), {
        action: TaxClassActivityActionValues.GROUP_UNMAPPED,
        params: { mapping: OrgTaxClassGroupsService.mappingOf(before) },
      });
      return remove();
    });
  }

  // Names a mapping's tax group for an activity: its name and code
  private static groupRef(mapping: TaxClassGroupDto): ActivityRef {
    return { id: mapping.taxGroupId, name: `${mapping.taxGroupName} (${mapping.taxGroupCode})` };
  }

  // A mapping as an activity keeps it
  private static mappingOf(mapping: TaxClassGroupDto): TaxClassActivityMapping {
    return {
      group: OrgTaxClassGroupsService.groupRef(mapping),
      countryCode: mapping.countryCode,
      maxUnitPrice: mapping.maxUnitPrice && {
        currency: mapping.maxUnitPrice.currency,
        value: mapping.maxUnitPrice.value,
      },
      validFrom: mapping.validFrom,
      validTo: mapping.validTo,
    };
  }

  // The fields of a mapping an edit can change, as an activity compares them
  private static fields(mapping: TaxClassGroupDto) {
    return {
      maxUnitPrice: mapping.maxUnitPrice?.value ?? null,
      currencyCode: mapping.maxUnitPrice?.currency ?? null,
      validFrom: mapping.validFrom,
      validTo: mapping.validTo,
    };
  }
}
