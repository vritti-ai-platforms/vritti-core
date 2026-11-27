import type { PurchaseOrderBillingSummaryDto } from '@domain/supplier-billing/dto/entity/purchase-order-billing-summary.dto';
import type { SupplierBillingDto } from '@domain/supplier-billing/dto/entity/supplier-billing.dto';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';

@Controller()
export class LePurchaseOrdersBillingController {
  private readonly logger = new Logger(LePurchaseOrdersBillingController.name);

  constructor(private readonly service: SupplierBillingDomainService) {}

  // Returns the invoices with a line invoicing the purchase order for the data table
  @MessagePattern({ cmd: 'le.purchaseOrders.billing.table' })
  table(
    @Payload() data: { purchaseOrderId: string } & TableState,
  ): Promise<{ result: SupplierBillingDto[]; count: number }> {
    const { purchaseOrderId, ...state } = data;
    this.logger.log(`le.purchaseOrders.billing.table — purchaseOrderId: ${purchaseOrderId}`);
    return this.service.findForTable(state, { purchaseOrderId });
  }

  // Rolls up the live invoices invoicing the order and the share of its due quantity invoiced
  @MessagePattern({ cmd: 'le.purchaseOrders.billing.summary' })
  summary(@Payload() data: { purchaseOrderId: string }): Promise<PurchaseOrderBillingSummaryDto> {
    this.logger.log(`le.purchaseOrders.billing.summary — purchaseOrderId: ${data.purchaseOrderId}`);
    return this.service.summaryForPurchaseOrder(data.purchaseOrderId);
  }
}
