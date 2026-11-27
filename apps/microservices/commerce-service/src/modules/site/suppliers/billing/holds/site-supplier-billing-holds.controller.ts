import { ReleaseSupplierBillingHoldDto } from '@domain/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { type NatsHeaders, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SupplierBillingService } from '../root/services/supplier-billing.service';

@Controller()
export class SiteSupplierBillingHoldsController {
  private readonly logger = new Logger(SiteSupplierBillingHoldsController.name);

  constructor(private readonly service: SupplierBillingService) {}

  // Releases an open hold of an invoice with a reason
  @MessagePattern({ cmd: 'site.suppliers.billing.holds.release' })
  release(
    @Payload() dto: ReleaseSupplierBillingHoldDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.holds.release — invoiceId: ${dto.supplierBillingId}, hold: ${dto.id}`);
    return this.service.releaseHold(dto, headers.userId);
  }
}
