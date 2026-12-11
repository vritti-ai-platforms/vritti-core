import type { SupplierSourcingRuleTableRowDto } from '@domain/supplier-items/dto/entity/sourcing-rule.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PoSupplierSourcingRulesService } from './services/po-supplier-sourcing-rules.service';

// The sites' sourcing rules naming a supplier, read-only to the purchasing org; the sites maintain them
@Controller()
export class PoSupplierSourcingRulesController {
  private readonly logger = new Logger(PoSupplierSourcingRulesController.name);

  constructor(private readonly service: PoSupplierSourcingRulesService) {}

  // Returns one page of the supplier's sourcing rules at the site the table's context names
  @MessagePattern({ cmd: 'po.suppliers.sourcingRules.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierSourcingRuleTableRowDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`po.suppliers.sourcingRules.table — supplierId: ${supplierId}`);
    return this.service.findForTable(supplierId, state);
  }
}
