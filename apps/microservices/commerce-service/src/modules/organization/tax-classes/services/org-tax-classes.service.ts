import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxClassDto } from '@domain/tax-classes/dto/entity/tax-class.dto';
import type { TaxClassCountsDto } from '@domain/tax-classes/dto/entity/tax-class-counts.dto';
import type { TaxClassTableRowDto } from '@domain/tax-classes/dto/entity/tax-class-table-row.dto';
import type { CreateTaxClassDto } from '@domain/tax-classes/dto/request/create-tax-class.dto';
import type { UpdateTaxClassDto } from '@domain/tax-classes/dto/request/update-tax-class.dto';
import { TaxClassesDomainService } from '@domain/tax-classes/services/tax-classes.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { TaxClassActivityActionValues, taxClassActivitySubject } from '@vritti/commerce-activities';
import { changesBetween } from '@vritti/platform/activity';

@Injectable()
export class OrgTaxClassesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly taxClasses: TaxClassesDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Creates a tax class, as the user
  create(dto: CreateTaxClassDto): Promise<CreateResponseDto<TaxClassDto>> {
    return this.database.runInTransaction(async () => {
      const result = await this.taxClasses.create(dto);
      await this.activitiesService.record(taxClassActivitySubject(result.data.id), {
        action: TaxClassActivityActionValues.CREATED,
        params: { code: result.data.code, isActive: result.data.isActive },
      });
      return result;
    });
  }

  // Renames a tax class, as the user
  async update(id: string, data: Omit<UpdateTaxClassDto, 'id'>): Promise<SuccessResponseDto> {
    const before = await this.taxClasses.findById(id);
    return this.database.runInTransaction(async () => {
      const result = await this.taxClasses.update(id, data);
      const changes = changesBetween(
        OrgTaxClassesService.fields(before),
        OrgTaxClassesService.fields(await this.taxClasses.findById(id)),
      );
      if (changes.length > 0) {
        await this.activitiesService.record(taxClassActivitySubject(id), {
          action: TaxClassActivityActionValues.CHANGED,
          params: {},
          changes,
        });
      }
      return result;
    });
  }

  // Activates or deactivates a tax class, as the user; switching it to the state it is already in records nothing
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const before = await this.taxClasses.findById(id);
    return this.database.runInTransaction(async () => {
      const result = await this.taxClasses.setActive(id, isActive);
      if (before.isActive !== isActive) {
        await this.activitiesService.record(taxClassActivitySubject(id), {
          action: isActive ? TaxClassActivityActionValues.ACTIVATED : TaxClassActivityActionValues.DEACTIVATED,
          params: {},
        });
      }
      return result;
    });
  }

  // Finds a tax class by ID
  findById(id: string): Promise<TaxClassDto> {
    return this.taxClasses.findById(id);
  }

  // Returns tax classes for the data table
  findForTable(state: TableState): Promise<{ result: TaxClassTableRowDto[]; count: number }> {
    return this.taxClasses.findForTable(state);
  }

  // Counts a tax class's group mappings, one per tab of its detail page
  findCounts(id: string): Promise<TaxClassCountsDto> {
    return this.taxClasses.findCounts(id);
  }

  // Deletes a tax class, as the user; the activity is recorded first so it still names the class
  delete(id: string): Promise<SuccessResponseDto> {
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(taxClassActivitySubject(id), {
        action: TaxClassActivityActionValues.DELETED,
        params: {},
      });
      return this.taxClasses.delete(id);
    });
  }

  // The fields of a tax class an edit can change, as an activity compares them
  private static fields(taxClass: TaxClassDto) {
    return { name: taxClass.name };
  }
}
