import type { PurchaseOrderDeliveryCostsDto } from '@domain/purchase-orders/dto/entity/purchase-order-delivery-costs.dto';
import type {
  AddPurchaseOrderDeliveryCostDto,
  RemovePurchaseOrderDeliveryCostDto,
  SetDeliveryCostReceiptPayeeDto,
  UpdatePurchaseOrderDeliveryCostDto,
} from '@domain/purchase-orders/dto/request/purchase-order-delivery-cost.dto';
import { PurchaseOrderDeliveryCostsDomainService } from '@domain/purchase-orders/services/purchase-order-delivery-costs.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { Injectable } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PurchaseOrdersDeliveryCostsService {
  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly deliveryCostsService: PurchaseOrderDeliveryCostsDomainService,
  ) {}

  // Adds a delivery cost to a purchase order, for all its lines or for one
  async add(dto: AddPurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    return this.database.runInTransaction(() => this.deliveryCostsService.add(po, dto));
  }

  // Changes how a delivery cost on a purchase order is charged or who is paid it
  async update(dto: UpdatePurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    return this.database.runInTransaction(() => this.deliveryCostsService.update(po, dto));
  }

  // Names who is paid what a goods receipt took of a delivery cost, until an invoice settles it
  async setReceiptPayee(dto: SetDeliveryCostReceiptPayeeDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    return this.deliveryCostsService.setReceiptPayee(po, dto.receiptId, dto.payeeSupplierId);
  }

  // Works a purchase order's delivery costs out again after its items were given what they are charged by
  async workOutAgain(purchaseOrderId: string): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(purchaseOrderId);
    return this.database.runInTransaction(() => this.deliveryCostsService.workOutAgain(po));
  }

  // A purchase order's goods, freight, insurance and customs with each delivery cost and what was received and invoiced
  // of it
  async findForOrder(purchaseOrderId: string): Promise<PurchaseOrderDeliveryCostsDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
    return this.deliveryCostsService.findForOrder(po);
  }

  // Removes a delivery cost from a purchase order
  async remove(dto: RemovePurchaseOrderDeliveryCostDto): Promise<SuccessResponseDto> {
    const po = await this.purchaseOrdersService.findWritableDetailOrThrow(dto.purchaseOrderId);
    return this.database.runInTransaction(() => this.deliveryCostsService.remove(po, dto.id));
  }
}
