import type { PurchaseOrderDeliveryCostsDto } from '@domain/purchase-orders/dto/entity/purchase-order-delivery-costs.dto';
import {
  AddPurchaseOrderDeliveryCostDto,
  RemovePurchaseOrderDeliveryCostDto,
  SetDeliveryCostReceiptPayeeDto,
  UpdatePurchaseOrderDeliveryCostDto,
} from '@domain/purchase-orders/dto/request/purchase-order-delivery-cost.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrdersDeliveryCostsService } from '@/modules/site/purchase-orders/delivery-costs/services/purchase-orders-delivery-costs.service';

@Controller()
export class PoPurchaseOrdersDeliveryCostsController {
  private readonly logger = new Logger(PoPurchaseOrdersDeliveryCostsController.name);

  constructor(private readonly service: PurchaseOrdersDeliveryCostsService) {}

  // Adds a delivery cost to a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.deliveryCosts.add' })
  add(@Payload() dto: AddPurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.add — id: ${dto.purchaseOrderId}, category: ${dto.category}`);
    return this.service.add(dto);
  }

  // Changes a delivery cost of a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.deliveryCosts.update' })
  update(@Payload() dto: UpdatePurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.update — id: ${dto.purchaseOrderId}, cost: ${dto.id}`);
    return this.service.update(dto);
  }

  // Names who is paid what a goods receipt took of a delivery cost
  @MessagePattern({ cmd: 'po.purchaseOrders.deliveryCosts.setReceiptPayee' })
  setReceiptPayee(@Payload() dto: SetDeliveryCostReceiptPayeeDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.setReceiptPayee — id: ${dto.purchaseOrderId}`);
    return this.service.setReceiptPayee(dto);
  }

  // Works a purchase order's delivery costs out again
  @MessagePattern({ cmd: 'po.purchaseOrders.deliveryCosts.workOutAgain' })
  workOutAgain(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.workOutAgain — id: ${data.id}`);
    return this.service.workOutAgain(data.id);
  }

  // Returns a purchase order's delivery costs
  @MessagePattern({ cmd: 'po.purchaseOrders.deliveryCosts' })
  find(@Payload() data: { id: string }): Promise<PurchaseOrderDeliveryCostsDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts — id: ${data.id}`);
    return this.service.findForOrder(data.id);
  }

  // Removes a delivery cost from a purchase order
  @MessagePattern({ cmd: 'po.purchaseOrders.deliveryCosts.remove' })
  remove(@Payload() dto: RemovePurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchaseOrders.deliveryCosts.remove — id: ${dto.purchaseOrderId}, cost: ${dto.id}`);
    return this.service.remove(dto);
  }
}
