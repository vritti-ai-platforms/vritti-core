import { AddSupplierBillingLineDto } from '@domain/supplier-billing/dto/request/add-supplier-billing-line.dto';
import { RefuseSupplierBillingLineDto } from '@domain/supplier-billing/dto/request/refuse-supplier-billing-line.dto';
import { UpdateSupplierBillingLineDto } from '@domain/supplier-billing/dto/request/update-supplier-billing-line.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { RpcLeCurrencyCode } from '@vritti/platform/tenancy/nats';
import { SupplierBillingLinesService } from '@/modules/site/suppliers/billing/lines/services/supplier-billing-lines.service';

@Controller()
export class LeSupplierBillingLinesController {
  private readonly logger = new Logger(LeSupplierBillingLinesController.name);

  constructor(private readonly service: SupplierBillingLinesService) {}

  // Adds an item line invoicing a received lot, or a charge line, to an invoice
  @MessagePattern({ cmd: 'le.supplierBilling.lines.create' })
  create(
    @Payload() dto: AddSupplierBillingLineDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.create — invoiceId: ${dto.supplierBillingId}, type: ${dto.lineType}`);
    return this.service.create(dto, leCurrencyCode);
  }

  // Updates a line of an invoice
  @MessagePattern({ cmd: 'le.supplierBilling.lines.update' })
  update(
    @Payload() dto: UpdateSupplierBillingLineDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.update — id: ${dto.id}`);
    return this.service.update(dto, leCurrencyCode);
  }

  // Refuses what a line bills of goods not received, or keeps it waiting for them
  @MessagePattern({ cmd: 'le.supplierBilling.lines.setRefused' })
  setRefused(
    @Payload() dto: RefuseSupplierBillingLineDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.setRefused — id: ${dto.id}, refused: ${dto.isRefused}`);
    return this.service.setRefused(dto, leCurrencyCode);
  }

  // Removes a line from an invoice
  @MessagePattern({ cmd: 'le.supplierBilling.lines.delete' })
  delete(
    @Payload() data: { supplierBillingId: string; id: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.supplierBilling.lines.delete — id: ${data.id}`);
    return this.service.delete(data.supplierBillingId, data.id, leCurrencyCode);
  }
}
