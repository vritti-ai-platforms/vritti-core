import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import type { TaxGroupRateDto } from '@domain/tax-groups/dto/entity/tax-group-rate.dto';
import type { CreateTaxGroupRateDto } from '@domain/tax-groups/dto/request/create-tax-group-rate.dto';
import type { UpdateTaxGroupRateDto } from '@domain/tax-groups/dto/request/update-tax-group-rate.dto';
import { TaxGroupRatesDomainService } from '@domain/tax-groups/services/tax-group-rates.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import {
  amountChangeBetween,
  TaxGroupActivityActionValues,
  type TaxGroupActivityRate,
  taxGroupActivitySubject,
} from '@vritti/commerce-activities';
import { type ActivityRef, changesBetween } from '@vritti/platform/activity';

// A group's dated rates; each write is recorded on the group
@Injectable()
export class OrgTaxGroupRatesService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly rates: TaxGroupRatesDomainService,
    private readonly activitiesService: ActivitiesDomainService,
  ) {}

  // Adds a rate to a group, as the user, naming the earlier rate it cut short if any
  create(dto: CreateTaxGroupRateDto): Promise<CreateResponseDto<TaxGroupRateDto>> {
    return this.database.runInTransaction(async () => {
      const { response, ended } = await this.rates.create(dto);
      await this.activitiesService.record(taxGroupActivitySubject(response.data.taxGroupId), {
        action: TaxGroupActivityActionValues.RATE_ADDED,
        params: {
          rate: OrgTaxGroupRatesService.rateOf(response.data),
          endedRate: ended && OrgTaxGroupRatesService.rateOf(ended),
        },
      });
      return response;
    });
  }

  // Updates a rate of a group, as the user; a save that changes nothing records nothing
  async update(dto: UpdateTaxGroupRateDto): Promise<SuccessResponseDto> {
    const before = await this.rates.findDetailById(dto.id);
    return this.database.runInTransaction(async () => {
      const result = await this.rates.update(dto);
      const after = await this.rates.findDetailById(dto.id);
      const changes = changesBetween(OrgTaxGroupRatesService.fields(before), OrgTaxGroupRatesService.fields(after));
      const amount = amountChangeBetween(before.amount, after.amount);
      if (changes.length > 0 || amount) {
        await this.activitiesService.record(taxGroupActivitySubject(after.taxGroupId), {
          action: TaxGroupActivityActionValues.RATE_CHANGED,
          params: {
            component: OrgTaxGroupRatesService.componentRef(after),
            jurisdiction: OrgTaxGroupRatesService.jurisdictionRef(after),
            amount,
          },
          changes,
        });
      }
      return result;
    });
  }

  // Returns a group's rates for the data table, optionally only those charged in a jurisdiction on a day
  findForTable(
    taxGroupId: string,
    state: TableState,
    context: { jurisdictionId?: string; asOf?: string },
  ): Promise<{ result: TaxGroupRateDto[]; count: number }> {
    return this.rates.findForTable(taxGroupId, state, context);
  }

  // Removes a rate from a group, as the user; a removal the domain refuses rolls the activity back with it
  async delete(taxGroupId: string, id: string): Promise<SuccessResponseDto> {
    const before = await this.rates.findDetailById(id);
    return this.database.runInTransaction(async () => {
      await this.activitiesService.record(taxGroupActivitySubject(before.taxGroupId), {
        action: TaxGroupActivityActionValues.RATE_REMOVED,
        params: { rate: OrgTaxGroupRatesService.rateOf(before) },
      });
      return this.rates.delete(taxGroupId, id);
    });
  }

  // Names a rate's tax component for an activity
  private static componentRef(rate: TaxGroupRateDto): ActivityRef {
    return { id: rate.taxComponentId, name: rate.taxComponentName };
  }

  // Names the jurisdiction a rate is charged in, or none for the whole country
  private static jurisdictionRef(rate: TaxGroupRateDto): ActivityRef | null {
    return OrgTaxGroupRatesService.refOf(rate.jurisdictionId, rate.jurisdictionName);
  }

  // Names the jurisdiction a rate's goods ship from, or none for anywhere
  private static originRef(rate: TaxGroupRateDto): ActivityRef | null {
    return OrgTaxGroupRatesService.refOf(rate.originJurisdictionId, rate.originJurisdictionName);
  }

  // Pairs an id with its name, or returns null when there is none
  private static refOf(id: string | null, name: string | null): ActivityRef | null {
    return id !== null && name !== null ? { id, name } : null;
  }

  // A rate as an activity keeps it
  private static rateOf(rate: TaxGroupRateDto): TaxGroupActivityRate {
    return {
      component: OrgTaxGroupRatesService.componentRef(rate),
      jurisdiction: OrgTaxGroupRatesService.jurisdictionRef(rate),
      originJurisdiction: OrgTaxGroupRatesService.originRef(rate),
      percent: rate.rate,
      amount: rate.amount && { value: rate.amount.value, currency: rate.amount.currency },
      measure: rate.measure,
      validFrom: rate.validFrom,
      validTo: rate.validTo,
    };
  }

  // The fields of a rate an edit can change, as an activity compares them; its amount is compared with its currency
  private static fields(rate: TaxGroupRateDto) {
    return {
      component: OrgTaxGroupRatesService.componentRef(rate),
      jurisdiction: OrgTaxGroupRatesService.jurisdictionRef(rate),
      originJurisdiction: OrgTaxGroupRatesService.originRef(rate),
      jurisdictionCheck: rate.jurisdictionCheck,
      calculation: rate.calculation,
      percent: rate.rate,
      measure: rate.measure,
      base: rate.base,
      sequence: rate.sequence,
      validFrom: rate.validFrom,
      validTo: rate.validTo,
    };
  }
}
