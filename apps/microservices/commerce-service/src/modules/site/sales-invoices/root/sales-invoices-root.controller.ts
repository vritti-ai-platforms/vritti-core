import type { SalesInvoiceDto } from '@domain/sales-invoices/dto/entity/sales-invoice.dto';
import type { SalesInvoiceDetailDto } from '@domain/sales-invoices/dto/entity/sales-invoice-detail.dto';
import type { SalesInvoiceView } from '@domain/sales-invoices/dto/entity/sales-invoice-view';
import { SalesInvoicesDomainService } from '@domain/sales-invoices/services/sales-invoices.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import { type NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';

@Controller()
export class SalesInvoicesRootController {
  private readonly logger = new Logger(SalesInvoicesRootController.name);

  constructor(private readonly service: SalesInvoicesDomainService) {}

  // Returns one sales invoice the site issued or received, with its lines, their taxes and its tax per component
  @MessagePattern({ cmd: 'site.salesInvoices.findById' })
  findById(@Payload() data: { id: string }): Promise<SalesInvoiceDetailDto> {
    this.logger.log(`site.salesInvoices.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns one page of the sales invoices the site issued, or of those addressed to it
  @MessagePattern({ cmd: 'site.salesInvoices.table' })
  table(
    @Payload() data: { view: SalesInvoiceView } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: SalesInvoiceDto[]; count: number }> {
    const { view, ...state } = data;
    this.logger.log(`site.salesInvoices.table — view: ${view}`);
    return this.service.findForTable(headers.siteId, view, state);
  }
}
