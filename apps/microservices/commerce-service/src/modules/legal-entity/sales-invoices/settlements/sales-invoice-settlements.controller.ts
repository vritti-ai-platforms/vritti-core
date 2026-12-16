import { RecordSalesInvoiceSettlementDto } from '@domain/sales-invoices/dto/request/record-sales-invoice-settlement.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import { SalesInvoiceSettlementsService } from './services/sales-invoice-settlements.service';

@Controller()
export class LeSalesInvoiceSettlementsController {
  private readonly logger = new Logger(LeSalesInvoiceSettlementsController.name);

  constructor(private readonly service: SalesInvoiceSettlementsService) {}

  // Records a settlement of an invoice another of our companies owes, on both companies' books
  @MessagePattern({ cmd: 'le.salesInvoices.settlements.create' })
  create(
    @Payload() dto: RecordSalesInvoiceSettlementDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`le.salesInvoices.settlements.create — id: ${dto.id}`);
    return this.service.create(dto, headers);
  }
}
