import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { PurchasesSupplierBillingService } from '@/modules/site/purchases/supplier-billing/services/purchases-supplier-billing.service';
import { LeCreatePurchaseSupplierBillingDto } from './dto/request/le-create-purchase-supplier-billing.dto';

@Controller()
export class LePurchasesSupplierBillingController {
  private readonly logger = new Logger(LePurchasesSupplierBillingController.name);

  constructor(private readonly service: PurchasesSupplierBillingService) {}

  // Drafts the supplier's invoice of what its POs invoiced on their own at one of the legal entity's sites received and did not invoice yet
  @MessagePattern({ cmd: 'le.purchases.supplierBilling.create' })
  create(
    @Payload() dto: LeCreatePurchaseSupplierBillingDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ supplierBillingId: string }>> {
    this.logger.log(`le.purchases.supplierBilling.create — site: ${dto.siteId}, supplier: ${dto.supplierId}`);
    const { siteId, ...invoice } = dto;
    return this.service.create(invoice, { siteId, leCurrencyCode: headers.leCurrencyCode });
  }
}
