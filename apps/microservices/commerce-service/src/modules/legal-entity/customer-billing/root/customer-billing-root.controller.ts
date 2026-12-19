import type { CustomerBillingDto } from '@domain/customer-billing/dto/entity/customer-billing.dto';
import type { CustomerBillingDetailDto } from '@domain/customer-billing/dto/entity/customer-billing-detail.dto';
import type { CustomerBillingView } from '@domain/customer-billing/dto/entity/customer-billing-view';
import { SetCustomerBillingEInvoiceDto } from '@domain/customer-billing/dto/request/set-customer-billing-e-invoice.dto';
import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';

@Controller()
export class LeCustomerBillingRootController {
  private readonly logger = new Logger(LeCustomerBillingRootController.name);

  constructor(private readonly service: CustomerBillingDomainService) {}

  // Records the e-invoice reference the tax authority gave one of the legal entity's invoices or credit notes
  @MessagePattern({ cmd: 'le.customerBilling.setEInvoice' })
  setEInvoice(
    @Payload() dto: SetCustomerBillingEInvoiceDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`le.customerBilling.setEInvoice — id: ${dto.id}`);
    return this.service.setEInvoice(dto, headers.legalEntityId);
  }

  // Returns one customer invoice the legal entity issued or received, with its lines, taxes, credit notes and settlements,
  // and whether the legal entity raised it
  @MessagePattern({ cmd: 'le.customerBilling.findById' })
  async findById(
    @Payload() data: { id: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CustomerBillingDetailDto & { issuedHere: boolean }> {
    this.logger.log(`le.customerBilling.findById — id: ${data.id}`);
    const invoice = await this.service.findById(data.id);
    return { ...invoice, issuedHere: invoice.legalEntityId === headers.legalEntityId };
  }

  // Returns one page of the customer invoices the legal entity issued, received, or still owes an e-invoice reference on
  @MessagePattern({ cmd: 'le.customerBilling.table' })
  table(
    @Payload() data: { view: CustomerBillingView } & TableState,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: CustomerBillingDto[]; count: number }> {
    const { view, ...state } = data;
    this.logger.log(`le.customerBilling.table — view: ${view}`);
    return this.service.findForLegalEntityTable(headers.legalEntityId, view, state);
  }
}
