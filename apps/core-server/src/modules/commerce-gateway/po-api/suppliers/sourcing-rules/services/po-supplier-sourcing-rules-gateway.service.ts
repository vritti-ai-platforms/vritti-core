import type {
  SourcingRuleTimelineRowResponseDto,
  SourcingRuleTimelineTableResponseDto,
} from '@commerce/supplier-items/dto/response/sourcing-rule-timeline-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';

@Injectable()
export class PoSupplierSourcingRulesGatewayService {
  private readonly logger = new Logger(PoSupplierSourcingRulesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Returns one page of the supplier's sourcing timeline at the table's site, with server-stored table state
  async findSourcingRulesTable(supplierId: string, userId: string): Promise<SourcingRuleTimelineTableResponseDto> {
    this.logger.log(`po.suppliers.sourcingRules.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-sourcing-rules`,
    );
    const { result, count } = await this.nats.send<{ result: SourcingRuleTimelineRowResponseDto[]; count: number }>(
      'commerce',
      'po.suppliers.sourcingRules.table',
      { supplierId, ...state },
    );
    return { result, count, state, activeViewId };
  }
}
