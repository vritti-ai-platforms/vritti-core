import type { ValuationRunDto } from '@domain/stock-valuation/dto/entity/valuation-run.dto';
import type { ValuationRunItemDto } from '@domain/stock-valuation/dto/entity/valuation-run-item.dto';
import type { ValuationSettingsDto } from '@domain/stock-valuation/dto/entity/valuation-settings.dto';
import type { CreateValuationRunDto } from '@domain/stock-valuation/dto/request/create-valuation-run.dto';
import type { UpdateValuationSettingsDto } from '@domain/stock-valuation/dto/request/update-valuation-settings.dto';
import { ValuationRunsDomainService } from '@domain/stock-valuation/services/valuation-runs.service';
import { ValuationSettingsDomainService } from '@domain/stock-valuation/services/valuation-settings.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';

@Injectable()
export class LeStockValuationService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly settingsService: ValuationSettingsDomainService,
    private readonly runsService: ValuationRunsDomainService,
  ) {}

  // Values the stock one of the legal entity's sites holds now, by the method given
  createRun(dto: CreateValuationRunDto, headers: NatsHeaders): Promise<CreateResponseDto<{ id: string }>> {
    return this.database.runInTransaction(() =>
      this.runsService.create(
        {
          siteId: dto.siteId,
          legalEntityId: headers.legalEntityId,
          method: dto.method,
          currencyCode: headers.leCurrencyCode,
        },
        headers.userId,
      ),
    );
  }

  // Saves how the legal entity values its stock
  updateSettings(dto: UpdateValuationSettingsDto, headers: NatsHeaders): Promise<SuccessResponseDto> {
    return this.settingsService.update(dto, headers);
  }

  // Returns one run
  findRun(id: string): Promise<ValuationRunDto> {
    return this.runsService.findById(id);
  }

  // Returns one page of the runs of the legal entity's sites
  runsTable(state: TableState): Promise<{ result: ValuationRunDto[]; count: number }> {
    return this.runsService.table(state);
  }

  // Returns one page of what a run valued
  runItemsTable(runId: string, state: TableState): Promise<{ result: ValuationRunItemDto[]; count: number }> {
    return this.runsService.itemsTable(runId, state);
  }

  // Returns how the legal entity values its stock
  findSettings(legalEntityId: string): Promise<ValuationSettingsDto> {
    return this.settingsService.find(legalEntityId);
  }
}
