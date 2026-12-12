import { CreatePurchaseSupplierBillingDto } from '@domain/purchases/dto/request/create-purchase-supplier-billing.dto';
import { assertServingPurchasingOrg } from '@domain/supplier-item-prices/price-workspace';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { PurchasesSupplierBillingService } from './services/purchases-supplier-billing.service';

@Controller()
export class PurchasesSupplierBillingController {
  private readonly logger = new Logger(PurchasesSupplierBillingController.name);

  constructor(private readonly service: PurchasesSupplierBillingService) {}

  // Drafts the supplier's invoice of what its POs invoiced on their own at the site received and did not invoice yet
  @MessagePattern({ cmd: 'site.purchases.supplierBilling.create' })
  create(
    @Payload() dto: CreatePurchaseSupplierBillingDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ supplierBillingId: string }>> {
    this.logger.log(
      `site.purchases.supplierBilling.create — supplier: ${dto.supplierId}, invoice: ${dto.documentNumber}`,
    );
    assertServingPurchasingOrg(headers, dto.purchasingOrganizationId);
    return this.service.create(dto, { leCurrencyCode: headers.leCurrencyCode });
  }
}
