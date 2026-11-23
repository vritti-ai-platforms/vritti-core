import { RejectPurchaseOrderDto } from '@domain/purchase-orders/dto/request/reject-purchase-order.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrdersApprovalService } from '@/modules/site/purchase-orders/approval/services/purchase-orders-approval.service';

@Controller()
export class LePurchaseOrdersApprovalController {
  private readonly logger = new Logger(LePurchaseOrdersApprovalController.name);

  constructor(private readonly service: PurchaseOrdersApprovalService) {}

  // Sends a purchase order at one of the legal entity's sites, for approval first when its supplier's enrollment asks
  @MessagePattern({ cmd: 'le.purchaseOrders.send' })
  send(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.send — id: ${data.id}`);
    return this.service.send(data.id, headers, leCurrencyCode);
  }

  // Approves a purchase order waiting for approval
  @MessagePattern({ cmd: 'le.purchaseOrders.approve' })
  approve(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.approve — id: ${data.id}`);
    return this.service.approve(data.id, headers);
  }

  // Rejects a purchase order waiting for approval back to draft with a reason
  @MessagePattern({ cmd: 'le.purchaseOrders.reject' })
  reject(@Payload() dto: RejectPurchaseOrderDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.reject — id: ${dto.id}`);
    return this.service.reject(dto, headers);
  }

  // Moves an approved purchase order back to draft
  @MessagePattern({ cmd: 'le.purchaseOrders.backToDraft' })
  backToDraft(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchaseOrders.backToDraft — id: ${data.id}`);
    return this.service.backToDraft(data.id);
  }
}
