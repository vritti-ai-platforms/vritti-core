import type {
  CreateValuationRunDto,
  UpdateValuationSettingsDto,
} from '@commerce/stock-valuation/dto/request/stock-valuation.dto';
import type {
  ValuationRunCreateResponseDto,
  ValuationRunItemResponseDto,
  ValuationRunItemTableResponseDto,
  ValuationRunResponseDto,
  ValuationRunTableResponseDto,
  ValuationSettingsResponseDto,
} from '@commerce/stock-valuation/dto/response/stock-valuation-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type ValuationRunRow = Omit<ValuationRunResponseDto, 'siteName' | 'siteCode'>;

// How a legal entity values its stock and the period-end runs that value a site's stock another way. Every call runs
// in the legal-entity workspace
@Injectable()
export class LeStockValuationGatewayService {
  private readonly logger = new Logger(LeStockValuationGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Values the stock one of the legal entity's sites holds now
  createRun(dto: CreateValuationRunDto): Promise<CreateResponseDto<ValuationRunCreateResponseDto>> {
    this.logger.log(`le.stockValuation.runs.create — site: ${dto.siteId}, method: ${dto.method}`);
    return this.nats.send('commerce', 'le.stockValuation.runs.create', dto);
  }

  // Saves how the legal entity values its stock
  updateSettings(dto: UpdateValuationSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log('le.stockValuation.settings.update');
    return this.nats.send('commerce', 'le.stockValuation.settings.update', dto);
  }

  // Returns a run with the name of its site
  async findRun(orgId: string, id: string): Promise<ValuationRunResponseDto> {
    this.logger.log(`le.stockValuation.runs.findById — id: ${id}`);
    const run = await this.nats.send<ValuationRunRow>('commerce', 'le.stockValuation.runs.findById', { id });
    const [sited] = await this.ownerNames.withSiteNames(orgId, [run]);
    return sited;
  }

  // Returns the runs table with the name of each run's site
  async findRunsForTable(orgId: string, userId: string): Promise<ValuationRunTableResponseDto> {
    this.logger.log('le.stockValuation.runs.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-le-valuation-runs');
    const { result, count } = await this.nats.send<{ result: ValuationRunRow[]; count: number }>(
      'commerce',
      'le.stockValuation.runs.table',
      state,
    );
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns the table of what a run valued, item by item
  async findRunItemsForTable(id: string, userId: string): Promise<ValuationRunItemTableResponseDto> {
    this.logger.log(`le.stockValuation.runs.itemsTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-valuation-run-items',
    );
    const { result, count } = await this.nats.send<{ result: ValuationRunItemResponseDto[]; count: number }>(
      'commerce',
      'le.stockValuation.runs.itemsTable',
      { id, state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns how the legal entity values its stock
  findSettings(): Promise<ValuationSettingsResponseDto> {
    this.logger.log('le.stockValuation.settings.find');
    return this.nats.send('commerce', 'le.stockValuation.settings.find', {});
  }
}
