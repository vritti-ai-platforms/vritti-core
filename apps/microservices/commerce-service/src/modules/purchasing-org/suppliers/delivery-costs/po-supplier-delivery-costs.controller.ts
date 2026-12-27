import type { SupplierDeliveryCostDto } from '@domain/supplier-delivery-costs/dto/entity/supplier-delivery-cost.dto';
import { AddSupplierDeliveryCostDto } from '@domain/supplier-delivery-costs/dto/request/add-supplier-delivery-cost.dto';
import { UpdateSupplierDeliveryCostDto } from '@domain/supplier-delivery-costs/dto/request/update-supplier-delivery-cost.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { PoSupplierDeliveryCostsService } from './services/po-supplier-delivery-costs.service';

@Controller()
export class PoSupplierDeliveryCostsController {
  private readonly logger = new Logger(PoSupplierDeliveryCostsController.name);

  constructor(private readonly service: PoSupplierDeliveryCostsService) {}

  // Adds a delivery cost the purchasing organization agreed with a supplier
  @MessagePattern({ cmd: 'po.suppliers.deliveryCosts.create' })
  create(
    @Payload() dto: AddSupplierDeliveryCostDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`po.suppliers.deliveryCosts.create — supplierId: ${dto.supplierId}, category: ${dto.category}`);
    return this.service.create(dto, headers.purchasingOrgId);
  }

  // Changes how a delivery cost is charged, its breaks, who is paid and when it ends
  @MessagePattern({ cmd: 'po.suppliers.deliveryCosts.update' })
  update(@Payload() dto: UpdateSupplierDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.deliveryCosts.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one page of a supplier's delivery costs in the purchasing organization
  @MessagePattern({ cmd: 'po.suppliers.deliveryCosts.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: SupplierDeliveryCostDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`po.suppliers.deliveryCosts.table — supplierId: ${supplierId}`);
    return this.service.findForTable(supplierId, headers.purchasingOrgId, state);
  }

  // Deletes a delivery cost
  @MessagePattern({ cmd: 'po.suppliers.deliveryCosts.delete' })
  delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.suppliers.deliveryCosts.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
