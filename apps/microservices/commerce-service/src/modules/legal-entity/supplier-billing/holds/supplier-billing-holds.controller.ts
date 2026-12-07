import { ReleaseSupplierBillingHoldDto } from '@domain/supplier-billing/dto/request/release-supplier-billing-hold.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { SupplierBillingService } from '@/modules/site/suppliers/billing/root/services/supplier-billing.service';

@Controller()
export class LeSupplierBillingHoldsController {
  private readonly logger = new Logger(LeSupplierBillingHoldsController.name);

  constructor(private readonly service: SupplierBillingService) {}

  // Releases an open hold of an invoice with a reason
  @MessagePattern({ cmd: 'le.supplierBilling.holds.release' })
  release(
    @Payload() dto: ReleaseSupplierBillingHoldDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.holds.release — invoiceId: ${dto.supplierBillingId}, hold: ${dto.id}`);
    return this.service.releaseHold(dto, headers.userId);
  }
}
