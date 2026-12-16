import type { SalesInvoiceDto } from '@domain/sales-invoices/dto/entity/sales-invoice.dto';
import type { SalesInvoiceDetailDto } from '@domain/sales-invoices/dto/entity/sales-invoice-detail.dto';
import type { SalesInvoiceView } from '@domain/sales-invoices/dto/entity/sales-invoice-view';
import { SetSalesInvoiceEInvoiceDto } from '@domain/sales-invoices/dto/request/set-sales-invoice-e-invoice.dto';
import { SalesInvoicesDomainService } from '@domain/sales-invoices/services/sales-invoices.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';

@Controller()
export class LeSalesInvoicesRootController {
  private readonly logger = new Logger(LeSalesInvoicesRootController.name);

  constructor(private readonly service: SalesInvoicesDomainService) {}

  // Records the e-invoice reference the tax authority gave one of the legal entity's invoices or credit notes
  @MessagePattern({ cmd: 'le.salesInvoices.setEInvoice' })
  setEInvoice(
    @Payload() dto: SetSalesInvoiceEInvoiceDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.salesInvoices.setEInvoice — id: ${dto.id}`);
    return this.service.setEInvoice(dto, headers.legalEntityId);
  }

  // Returns one sales invoice the legal entity issued or received, with its lines, taxes, credit notes and settlements,
  // and whether the legal entity raised it
  @MessagePattern({ cmd: 'le.salesInvoices.findById' })
  async findById(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SalesInvoiceDetailDto & { issuedHere: boolean }> {
    this.logger.log(`le.salesInvoices.findById — id: ${data.id}`);
    const invoice = await this.service.findById(data.id);
    return { ...invoice, issuedHere: invoice.legalEntityId === headers.legalEntityId };
  }

  // Returns one page of the sales invoices the legal entity issued, received, or still owes an e-invoice reference on
  @MessagePattern({ cmd: 'le.salesInvoices.table' })
  table(
    @Payload() data: { view: SalesInvoiceView } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: SalesInvoiceDto[]; count: number }> {
    const { view, ...state } = data;
    this.logger.log(`le.salesInvoices.table — view: ${view}`);
    return this.service.findForLegalEntityTable(headers.legalEntityId, view, state);
  }
}
