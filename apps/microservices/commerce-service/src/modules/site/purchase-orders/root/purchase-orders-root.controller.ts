import type { PurchaseOrderDto } from '@domain/purchase-orders/dto/entity/purchase-order.dto';
import type { PurchaseOrderCountsDto } from '@domain/purchase-orders/dto/entity/purchase-order-counts.dto';
import type { PurchaseOrderDetailDto } from '@domain/purchase-orders/dto/entity/purchase-order-detail.dto';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { PurchaseOrderProblemsDto } from './dto/entity/purchase-order-problems.dto';
import { PurchaseOrdersService } from './services/purchase-orders-root.service';

@Controller()
export class PurchaseOrdersRootController {
  private readonly logger = new Logger(PurchaseOrdersRootController.name);

  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly service: PurchaseOrdersService,
  ) {}

  // Marks a confirmed purchase order delivery completed, cancelling what its lines still had to receive
  @MessagePattern({ cmd: 'site.purchaseOrders.completeDelivery' })
  completeDelivery(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchaseOrders.completeDelivery — id: ${data.id}`);
    return this.service.completeDelivery(data.id);
  }

  // Returns one purchase order with what the user may do with its approval
  @MessagePattern({ cmd: 'site.purchaseOrders.findById' })
  findById(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<PurchaseOrderDetailDto> {
    this.logger.log(`site.purchaseOrders.findById — id: ${data.id}`);
    return this.service.findById(data.id, headers.userId || null);
  }

  // Returns one page of the site's purchase orders
  @MessagePattern({ cmd: 'site.purchaseOrders.table' })
  table(@Payload() state: TableState): Promise<{ result: PurchaseOrderDto[]; count: number }> {
    this.logger.log('site.purchaseOrders.table');
    return this.purchaseOrdersService.findForTable(state);
  }

  // Returns the flags raised on a purchase order's receipts and the open holds on its invoices, grouped by order line
  @MessagePattern({ cmd: 'site.purchaseOrders.problems' })
  problems(
    @Payload() data: { id: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<PurchaseOrderProblemsDto> {
    this.logger.log(`site.purchaseOrders.problems — id: ${data.id}`);
    return this.service.findProblems(data.id, leCurrencyCode);
  }

  // Counts a purchase order's lines and the deliveries, receipts and invoices on them, one per tab of its detail page
  @MessagePattern({ cmd: 'site.purchaseOrders.findCounts' })
  findCounts(@Payload() data: { id: string }): Promise<PurchaseOrderCountsDto> {
    this.logger.log(`site.purchaseOrders.findCounts — id: ${data.id}`);
    return this.purchaseOrdersService.findCounts(data.id);
  }
}
