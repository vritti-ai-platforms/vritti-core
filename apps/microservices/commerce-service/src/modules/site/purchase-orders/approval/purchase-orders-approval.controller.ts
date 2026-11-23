import { RejectPurchaseOrderDto } from '@domain/purchase-orders/dto/request/reject-purchase-order.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrdersApprovalService } from './services/purchase-orders-approval.service';

@Controller()
export class PurchaseOrdersApprovalController {
  private readonly logger = new Logger(PurchaseOrdersApprovalController.name);

  constructor(private readonly service: PurchaseOrdersApprovalService) {}

  // Sends a draft purchase order, for approval first when its supplier's enrollment asks for it, or an approved one
  @MessagePattern({ cmd: 'site.purchaseOrders.send' })
  send(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchaseOrders.send — id: ${data.id}`);
    return this.service.send(data.id, headers, leCurrencyCode);
  }

  // Approves a purchase order waiting for approval
  @MessagePattern({ cmd: 'site.purchaseOrders.approve' })
  approve(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchaseOrders.approve — id: ${data.id}`);
    return this.service.approve(data.id, headers);
  }

  // Rejects a purchase order waiting for approval back to draft with a reason
  @MessagePattern({ cmd: 'site.purchaseOrders.reject' })
  reject(@Payload() dto: RejectPurchaseOrderDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchaseOrders.reject — id: ${dto.id}`);
    return this.service.reject(dto, headers);
  }

  // Moves an approved purchase order back to draft
  @MessagePattern({ cmd: 'site.purchaseOrders.backToDraft' })
  backToDraft(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchaseOrders.backToDraft — id: ${data.id}`);
    return this.service.backToDraft(data.id);
  }
}
