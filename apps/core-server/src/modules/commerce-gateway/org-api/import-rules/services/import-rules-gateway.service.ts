import type { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import type {
  CreateImportChargeDto,
  UpdateImportChargeDto,
} from '@commerce/import-rules/dto/request/import-charge.dto';
import type {
  CreateImportTariffDto,
  UpdateImportTariffDto,
} from '@commerce/import-rules/dto/request/import-tariff.dto';
import type {
  CreateImportValueRuleDto,
  UpdateImportValueRuleDto,
} from '@commerce/import-rules/dto/request/import-value-rule.dto';
import type {
  ImportChargeResponseDto,
  ImportChargeTableResponseDto,
  ImportTariffResponseDto,
  ImportTariffTableResponseDto,
  ImportValueRuleResponseDto,
  ImportValueRuleTableResponseDto,
} from '@commerce/import-rules/dto/response/import-rule-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { CommerceActivityFeatureValues } from '@vritti/commerce-activities';

@Injectable()
export class ImportRulesGatewayService {
  private readonly logger = new Logger(ImportRulesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly activities: ActivitiesGatewayService,
  ) {}

  // Adds a duty, import tax or fee a country charges on imports
  createCharge(dto: CreateImportChargeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`org.importRules.charges.create — ${dto.countryCode}/${dto.code}`);
    return this.nats.send('commerce', 'org.importRules.charges.create', dto);
  }

  // Adds what a charge comes to for some goods from a day on
  createTariff(dto: CreateImportTariffDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`org.importRules.tariffs.create — charge: ${dto.chargeId}`);
    return this.nats.send('commerce', 'org.importRules.tariffs.create', dto);
  }

  // Sets what a country counts in the value it charges import duty on
  createValueRule(dto: CreateImportValueRuleDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`org.importRules.valueRules.create — ${dto.countryCode}`);
    return this.nats.send('commerce', 'org.importRules.valueRules.create', dto);
  }

  // Changes how an import charge is worked out
  updateCharge(id: string, dto: UpdateImportChargeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.charges.update — id: ${id}`);
    return this.nats.send('commerce', 'org.importRules.charges.update', { ...dto, id });
  }

  // Changes a tariff's goods, rate or dates
  updateTariff(id: string, dto: UpdateImportTariffDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.tariffs.update — id: ${id}`);
    return this.nats.send('commerce', 'org.importRules.tariffs.update', { ...dto, id });
  }

  // Changes what a country counts in the value it charges import duty on
  updateValueRule(id: string, dto: UpdateImportValueRuleDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.valueRules.update — id: ${id}`);
    return this.nats.send('commerce', 'org.importRules.valueRules.update', { ...dto, id });
  }

  // Returns import charges for the data table with server-stored state
  findChargesTable(userId: string): Promise<ImportChargeTableResponseDto> {
    return this.tableOf<ImportChargeResponseDto>(
      userId,
      'commerce-org-import-charges',
      'org.importRules.charges.table',
    );
  }

  // Returns tariffs for the data table with server-stored state
  findTariffsTable(userId: string): Promise<ImportTariffTableResponseDto> {
    return this.tableOf<ImportTariffResponseDto>(
      userId,
      'commerce-org-import-tariffs',
      'org.importRules.tariffs.table',
    );
  }

  // Returns the countries' customs value rules for the data table with server-stored state
  findValueRulesTable(userId: string): Promise<ImportValueRuleTableResponseDto> {
    return this.tableOf<ImportValueRuleResponseDto>(
      userId,
      'commerce-org-import-value-rules',
      'org.importRules.valueRules.table',
    );
  }

  // Returns the newest activities on every import rule and who did each, as the user's saved context asks
  findActivities(query: ActivityPageQueryDto, orgId: string, userId: string): Promise<ActivityPageResponseDto> {
    return this.activities.findFeaturePage('org', orgId, userId, CommerceActivityFeatureValues.IMPORT_RULES, query);
  }

  // Returns the import rules activity calendar: the first and last activity, counted by the hour or the day
  findActivityCalendar(query: ActivityCalendarQueryDto, userId: string): Promise<ActivityCalendarResponseDto> {
    return this.activities.findFeatureCalendar('org', userId, CommerceActivityFeatureValues.IMPORT_RULES, query);
  }

  // Deletes an import charge with its tariffs
  deleteCharge(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.charges.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.importRules.charges.delete', { id });
  }

  // Deletes a tariff
  deleteTariff(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.tariffs.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.importRules.tariffs.delete', { id });
  }

  // Deletes a country's customs value rule
  deleteValueRule(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.importRules.valueRules.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.importRules.valueRules.delete', { id });
  }

  // Reads one page of rules by the user's saved table state
  private async tableOf<TRow>(userId: string, slug: string, cmd: string) {
    this.logger.log(cmd);
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, slug);
    const { result, count } = await this.nats.send<{ result: TRow[]; count: number }>('commerce', cmd, state);
    return { result, count, state, activeViewId };
  }
}
