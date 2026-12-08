import type { SupplierQuotationResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-response.dto';
import type { SupplierQuotationTableResponseDto } from '@commerce/supplier-quotations/dto/response/supplier-quotation-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';

@Injectable()
export class PoSupplierQuotationsGatewayService {
  private readonly logger = new Logger(PoSupplierQuotationsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Returns one page of a supplier's quotations to the purchasing organization by the user's saved table state
  async findForTable(supplierId: string, userId: string): Promise<SupplierQuotationTableResponseDto> {
    this.logger.log(`po.suppliers.quotations.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-quotations`,
    );
    const { result, count } = await this.nats.send<{ result: SupplierQuotationResponseDto[]; count: number }>(
      'commerce',
      'po.suppliers.quotations.table',
      { supplierId, ...state },
    );
    return { result, count, state, activeViewId };
  }
}
