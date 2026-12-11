import { type SupplierSourcingRuleTableRowResponseDto } from '@commerce/supplier-items/dto/response/supplier-sourcing-rule-table-row-response.dto';
import { type SupplierSourcingRulesTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-sourcing-rules-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { OwnerNameService } from '@/owner-names/owner-name.service';

@Injectable()
export class PoSupplierSourcingRulesGatewayService {
  private readonly logger = new Logger(PoSupplierSourcingRulesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Returns the supplier's sourcing rules at the table's site, named by site, with server-stored table state
  async findSourcingRulesTable(
    supplierId: string,
    userId: string,
    orgId: string,
  ): Promise<SupplierSourcingRulesTableResponseDto> {
    this.logger.log(`po.suppliers.sourcingRules.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-sourcing-rules`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<SupplierSourcingRuleTableRowResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'po.suppliers.sourcingRules.table', { supplierId, ...state });
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }
}
