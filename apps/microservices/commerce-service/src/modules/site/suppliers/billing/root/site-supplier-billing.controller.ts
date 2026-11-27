import type {
  SupplierBillingDetailDto,
  SupplierBillingDto,
} from '@domain/supplier-billing/dto/entity/supplier-billing.dto';
import type { SupplierBillingCountsDto } from '@domain/supplier-billing/dto/entity/supplier-billing-counts.dto';
import { CreateSupplierBillingDto } from '@domain/supplier-billing/dto/request/create-supplier-billing.dto';
import { InvoiceableGoodsReceiptsQueryDto } from '@domain/supplier-billing/dto/request/invoiceable-goods-receipts-query.dto';
import { UpdateSupplierBillingDto } from '@domain/supplier-billing/dto/request/update-supplier-billing.dto';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { type NatsHeaders, RpcLeCurrencyCode, RpcNatsHeaders } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { InvoiceableGoodsReceiptWithDisplayDto } from './dto/entity/invoiceable-goods-receipt-with-display.dto';
import { SupplierBillingService } from './services/supplier-billing.service';

@Controller()
export class SiteSupplierBillingController {
  private readonly logger = new Logger(SiteSupplierBillingController.name);

  constructor(
    private readonly invoicesService: SupplierBillingDomainService,
    private readonly service: SupplierBillingService,
  ) {}

  // Records a draft invoice of the supplier at the site
  @MessagePattern({ cmd: 'site.suppliers.billing.create' })
  create(
    @Payload() dto: CreateSupplierBillingDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<SupplierBillingDto>> {
    this.logger.log(`site.suppliers.billing.create — supplierId: ${dto.supplierId}, number: ${dto.documentNumber}`);
    return this.service.create(dto, { leCurrencyCode: headers.leCurrencyCode });
  }

  // Updates an invoice's header
  @MessagePattern({ cmd: 'site.suppliers.billing.update' })
  update(
    @Payload() dto: UpdateSupplierBillingDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.update — id: ${dto.id}`);
    return this.service.update(dto, leCurrencyCode);
  }

  // Posts a draft invoice, setting the final cost of the stock it invoices
  @MessagePattern({ cmd: 'site.suppliers.billing.post' })
  post(
    @Payload() data: { id: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.suppliers.billing.post — id: ${data.id}`);
    return this.service.post(data.id, leCurrencyCode, headers.userId || null);
  }

  // Returns one of the supplier's invoices with its lines and holds
  @MessagePattern({ cmd: 'site.suppliers.billing.findById' })
  findById(
    @Payload() data: { supplierId: string; id: string },
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<SupplierBillingDetailDto> {
    this.logger.log(`site.suppliers.billing.findById — supplierId: ${data.supplierId}, id: ${data.id}`);
    return this.invoicesService.findById(data.id, leCurrencyCode, { supplierId: data.supplierId });
  }

  // Returns the supplier's invoices at the caller's site for the data table
  @MessagePattern({ cmd: 'site.suppliers.billing.table' })
  table(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierBillingDto[]; count: number }> {
    const { supplierId, ...state } = data;
    this.logger.log(`site.suppliers.billing.table — supplierId: ${supplierId}`);
    return this.invoicesService.findForTable(state, { supplierId });
  }

  // Counts one of the supplier's invoices' lines and holds, one per tab of its detail page
  @MessagePattern({ cmd: 'site.suppliers.billing.findCounts' })
  findCounts(@Payload() data: { supplierId: string; id: string }): Promise<SupplierBillingCountsDto> {
    this.logger.log(`site.suppliers.billing.findCounts — supplierId: ${data.supplierId}, id: ${data.id}`);
    return this.invoicesService.findCounts(data.id, { supplierId: data.supplierId });
  }

  // Returns the supplier's posted receipt lots at the site still to invoice, for an invoice's line picker
  @MessagePattern({ cmd: 'site.suppliers.billing.invoiceableGoodsReceipts' })
  invoiceableGoodsReceipts(
    @Payload() query: InvoiceableGoodsReceiptsQueryDto,
    @RpcLeCurrencyCode() leCurrencyCode: string,
  ): Promise<InvoiceableGoodsReceiptWithDisplayDto[]> {
    this.logger.log(`site.suppliers.billing.invoiceableGoodsReceipts — supplierId: ${query.supplierId}`);
    return this.service.findInvoiceableGoodsReceipts(query, leCurrencyCode);
  }
}
