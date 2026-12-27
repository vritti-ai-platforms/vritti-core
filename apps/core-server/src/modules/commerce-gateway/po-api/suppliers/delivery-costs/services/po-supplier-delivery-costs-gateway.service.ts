import type { AddSupplierDeliveryCostDto } from '@commerce/supplier-delivery-costs/dto/request/add-supplier-delivery-cost.dto';
import type { UpdateSupplierDeliveryCostDto } from '@commerce/supplier-delivery-costs/dto/request/update-supplier-delivery-cost.dto';
import type {
  SupplierDeliveryCostResponseDto,
  SupplierDeliveryCostTableResponseDto,
} from '@commerce/supplier-delivery-costs/dto/response/supplier-delivery-cost-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PoSupplierDeliveryCostsGatewayService {
  private readonly logger = new Logger(PoSupplierDeliveryCostsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Adds a delivery cost the purchasing organization agreed with a supplier
  create(supplierId: string, dto: AddSupplierDeliveryCostDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`po.suppliers.deliveryCosts.create — supplierId: ${supplierId}, category: ${dto.category}`);
    return this.nats.send('commerce', 'po.suppliers.deliveryCosts.create', { supplierId, ...dto });
  }

  // Changes how a delivery cost is charged, its breaks, who is paid and when it ends
  update(id: string, dto: UpdateSupplierDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.deliveryCosts.update — id: ${id}`);
    return this.nats.send('commerce', 'po.suppliers.deliveryCosts.update', { id, ...dto });
  }

  // The supplier's delivery costs in the purchasing organization, with server-stored table state
  async findForTable(supplierId: string, userId: string): Promise<SupplierDeliveryCostTableResponseDto> {
    this.logger.log(`po.suppliers.deliveryCosts.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-supplier-${supplierId}-delivery-costs`,
    );
    const { result, count } = await this.nats.send<{ result: SupplierDeliveryCostResponseDto[]; count: number }>(
      'commerce',
      'po.suppliers.deliveryCosts.table',
      { supplierId, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Deletes a delivery cost; orders that copied it keep their copy
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.deliveryCosts.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.suppliers.deliveryCosts.delete', { id });
  }
}
